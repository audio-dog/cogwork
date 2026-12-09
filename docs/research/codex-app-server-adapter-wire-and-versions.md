# The wire and the versions

Part of [the Codex adapter on `codex app-server`](./codex-app-server-adapter.md).

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs on 2026-12-09, **[I]** inference.
The source is `.repos/codex` (a commit of 2026-12-01) and `.repos/t3code`. The docs are
[Codex App Server](https://developers.openai.com/codex/app-server).

## One turn

Each message is one JSON object on one line, with no `jsonrpc` field [R].

1. `initialize` with `clientInfo`, then the notification `initialized`. The response has the
   `userAgent`, and that text has the CLI version (`…/0.175.0 …`) [R]. So the adapter reads the
   version of the CLI with no second process.
2. `thread/start`, or `thread/resume` with `threadId` and `excludeTurns: true` for a thread that the
   process does not have in memory. The two take the same settings: `approvalPolicy`, `sandbox`,
   `approvalsReviewer`, `model`, `developerInstructions`, `config` [R].
3. `turn/start` with `threadId` and `input`, and `outputSchema` for structured output [R]. The
   response has the turn id.
4. Notifications: `item/started`, `item/agentMessage/delta`, `item/completed`,
   `thread/tokenUsage/updated`, and `turn/completed` with the status `completed`, `interrupted` or
   `failed` [R].
5. The end of stdin. The app-server ends less than 0.1 s after it, with exit code 0 [R].

A process that the adapter keeps does step 1 one time, step 2 one time for each thread, and no
step 5.

## What the adapter must do

1. **Send only the input that the Codex thread does not have.** After a failed turn, the thread on
   disk has the prompt of that turn, and the transcript has no reply after it. The rule "each user
   message after the last message of the agent" then sends the prompt a second time. The first run of
   case 10 did that: Codex started the same command again [R]. The probe counts the user messages
   that Codex took. An adapter of Cogwork needs that fact from the layer above, or from the thread.
2. **Read the stream apart from the consumer.** After a cancel the engine stops the stream at once.
   The read must continue, to get the answer of `turn/interrupt` and the last `turn/completed` [R].
3. **A stream that ends with no `turn/completed` is a failed turn.** The exit code of the sandbox
   does not show a failure [S], [R in the Claude Agent SDK prototype].
4. **Set `approvalsReviewer: "user"`.** The Codex configuration of this machine has `auto_review`,
   and a thread gets that value when the adapter sends none [R, the response of `thread/start`].
5. **Use a thread that is not `ephemeral`** when a later process must resume it. Codex writes it
   under `sessions` in `CODEX_HOME`, as `codex exec` does now [S].
6. **Give the tools in the `config` of `thread/start` and `thread/resume`**, as a key
   `mcp_servers.<name>` with an object: `url`, `http_headers`, and `default_tools_approval_mode` [R].
   The bearer token is then on stdin. `@tanstack/ai-codex` puts it into a `--config` argument of the
   command line [S].

## Steer

- The request is `turn/steer` with `threadId`, `expectedTurnId`, `input` and `clientUserMessageId`.
  The response has the turn id. It comes at once: Codex has the steer in the queue of the turn, and
  the model did not read it [R].
- Codex takes the steer before its next request to the model [S, `core/src/session/turn.rs:549`].
  It then writes `item/started` and `item/completed` for an item `userMessage` with
  `clientId` equal to the `clientUserMessageId` [R]. That item is the confirmation. In case 1 it came
  9 s after the response, when the command ended.
- A steer during the last answer opens the turn again [R, case 2], [S, `core/src/tasks/regular.rs:166`].
- An interrupt removes a steer from the queue [R, case 11], [S, `core/src/tasks/mod.rs:722`]. So
  Codex needs no option such as `cancelQueued` of Claude Code.
- Codex has no request that removes one steer from the queue of the turn [R, the client requests in
  the schema of the CLI]. So the case "the CLI removes the steer" of the steer decision does not
  exist for Codex.
- Codex has a second queue, for messages that wait for the next turn: the experimental requests
  `thread/queue/add`, `list`, `update`, `reorder`, `delete` and `start` [R, the schema]. Not run.
  t3code does not use it [S].
- With no active turn, the server answers the error `no active turn to steer` [R in the patch
  ticket]. A review turn and a compact turn refuse a steer [S].
- `turn/steer` takes no `model`, `cwd`, `sandboxPolicy` or `outputSchema` [D].

## Approvals

| Request                                 | When                                                                                                     | The answer                                                                                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `item/commandExecution/requestApproval` | A command that the policy does not permit.                                                               | `{ "decision": … }`: `accept`, `acceptForSession`, `decline`, `cancel`, or an object `acceptWithExecpolicyAmendment` [R for the first four]. `cancel` also stops the turn [R, the schema]. |
| `item/fileChange/requestApproval`       | A file change. Not run.                                                                                  | `accept`, `acceptForSession`, `decline`, `cancel` [D].                                                                                                                                     |
| `item/permissions/requestApproval`      | More permissions for the turn or the session. Not run.                                                   | The granted permissions, and `scope: "turn"` or `"session"` [S].                                                                                                                           |
| `mcpServer/elicitation/request`         | A call of an MCP tool that needs an approval [R]. Also a form or a link that an MCP server asks for [S]. | `{ "action": "accept", "content": {} }`, `decline` or `cancel` [R for `accept`].                                                                                                           |
| `item/tool/requestUserInput`            | The question tool.                                                                                       | `{ "answers": { "<id>": { "answers": ["…"] } } }` [R].                                                                                                                                     |

- **`availableDecisions`** is the list that a client can show. For `echo hi > made.txt` it had
  `accept`, `acceptWithExecpolicyAmendment` and `cancel`: no `decline` and no `acceptForSession`.
  Codex accepted `decline` and `acceptForSession` [R]. t3code does not read the list [S].
- **`acceptWithExecpolicyAmendment`** writes a rule that stays after the session: the file
  `rules/default.rules` in `CODEX_HOME` [S, `core/src/exec_policy.rs:966`]. With Host login that is
  the Codex configuration of the person. Not run, for that reason.
- **The approval of an MCP tool** has `_meta.codex_approval_kind: "mcp_tool_call"`, the tool name,
  its description, its parameters, and `persist: ["session", "always"]` [R]. The probe answers with
  no `persist` value.
- **`default_tools_approval_mode: "approve"`** on the server entry makes Codex call the tools with
  no request, also with `approvalPolicy: "never"` [R, case 14]. Cogwork sets it now [S].
- **`serverRequest/resolved`** comes after each answer, with the request id and no decision [R].
- **A denial has no reason.** `decline` is one word. The agent gets a refusal with no text of the
  person [R].

## Questions

- The agent has the tool `request_user_input` in its list [R]. The request comes to the client in
  Plan mode, or with the feature `default_mode_request_user_input` in the `config` of the thread
  [R]. Codex marks that feature as under development [S].
- One request can have 1 to 3 questions [D]. Each has `id`, `header`, `question`, `isOther`,
  `isSecret` and `options` with `label` and `description` [R].
- In case 8 the agent set `isOther` on the two questions, so each answer can be free text [R].
- The request and its fields have the mark "experimental" in the protocol [S], [D].

## What the translator loses

`translateThreadEvents` reads the items of `codex exec`. The map gives it the app-server items
`agentMessage`, `reasoning`, `commandExecution`, `fileChange`, `mcpToolCall` and `webSearch` [R for
the first, third and fifth]. These facts of the app-server have no place in it:

- **The phase of an agent message.** Codex writes `commentary` messages and one `final_answer`. The
  translator makes each one an assistant text. So the text of a turn was `I’ll run the
  command.DONE` [R]. `codex exec` gives the same messages now [I].
- The output of a command while it runs, the reasoning while it comes, the plan, the working folder
  of a command, and the items of Subagents [S].
- **A command that runs at the end of the turn.** The translator gives it the result
  `{"status":"interrupted"}`. In the session mode the command runs on [R, case 19].
- **The usage of one turn.** `thread/tokenUsage/updated` has the total of the thread and the last
  request [R]. The probe gives the total of the thread.

## The CLI versions

`codex app-server generate-json-schema --experimental` writes the protocol of a CLI with no sign-in
and no model call. The table is from that schema [R], for four versions that `npx` started.

| In the schema                                                                                                         | 0.149.0 | 0.156.0 | 0.159.0 | 0.175.0 |
| --------------------------------------------------------------------------------------------------------------------- | ------- | ------- | ------- | ------- |
| `thread/start`, `thread/resume` with `excludeTurns`, `turn/start` with `outputSchema`, `turn/steer`, `turn/interrupt` | Yes     | Yes     | Yes     | Yes     |
| `clientUserMessageId` of `turn/steer`, and `clientId` of the item `userMessage`                                       | Yes     | Yes     | Yes     | Yes     |
| `developerInstructions` and `approvalsReviewer` of `thread/start`                                                     | Yes     | Yes     | Yes     | Yes     |
| The five server requests of the table above                                                                           | Yes     | Yes     | Yes     | Yes     |
| `availableDecisions` of a command approval                                                                            | Yes     | Yes     | Yes     | Yes     |

- The Codex Harness of Cogwork requires `>=0.149.0` now [S, `packages/codex-cli/src/harness.ts`].
  The schema of 0.149.0 has each method and each field that the probe uses. No turn ran on a CLI
  older than 0.175.0.
- t3code supports `>=0.156.0`, recommends `>=0.159.0`, and refuses a CLI older than 0.149.0
  [S, `apps/server/src/provider/model-manifest.json`]. It sets `thread_unload_delay_secs=0`, a key
  that a CLI older than 0.154 refuses with `--strict-config` [S, `codexLaunchArgs.ts`].
- The WebSocket transport of the app-server is "experimental and unsupported" [D]. The probe uses
  stdio, which is the default.
- "If you are automating jobs or running Codex in CI, use the Codex SDK instead" [D]. The Codex SDK
  starts `codex exec`, as `@tanstack/ai-codex` does [S]. See
  [the decision](./codex-app-server-adapter-decision.md).
