# A live turn in TanStack AI for Claude Code: prototype result

Date: 2026-12-03. Question: can one `@tanstack/ai-harness` session drive the real `claude` CLI as its
main agent with steer, an approval wait, and a question, in one CLI process for each turn?

**Answer.** Yes. The five cases passed against Claude Code 2.1.334 through `defineHarness` with
`claudeCodeText` as the `adapter`. The change is additive: 482 source lines in four packages, with
tests and docs. No layer stopped it. Three results change the earlier design: approvals and
questions need no input stream, the CLI stops a permission call after 300 seconds unless the adapter
sets a timeout, and a steer that arrives late starts a second turn in the same process.

Labels: **[R]** ran, **[S]** read in source, **[I]** inference. "Real" means the real CLI with the
person's sign-in and the `haiku` model. "Fake" means a script that makes no model call. Paths are in
`~/sites/ai`. This file extends [`coding-cli-live-turn-tests.md`](./coding-cli-live-turn-tests.md).

## The five cases

Command for cases 1 to 4, after a build:
`node packages/ai-claude-code/prototype-live-turn/real-claude.mjs steer|approval|question|cancel`.
The script counts CLI processes with a wrapper that logs each start and exit of `claude`.

| Case | Result | Evidence [R, real] |
|---|---|---|
| 1. Steer | Passed | Prompt: `sleep 12; echo slept`, then reply `ALPHA`. Steer at 4.0 s, during the tool call: reply `BRAVO`. Tool result at 14.4 s. Reply: `BRAVO`. 1 CLI start, exit code 0, 1 model call. The steer receipt names the turn that runs. The steer settles `completed` with that turn. |
| 2. Approval | Passed | Wait at 1.1 s: `Approve Bash: echo hi > made.txt`. During 6 s: turn open, CLI alive, no file. `session.answer` with `{ approved: true }`: tool result at 8.4 s, reply `DONE`, file present. 1 CLI start, exit code 0. The same case with a wait of 330 s also passed. |
| 3. Question | Passed | Wait at 1.4 s. Its `schema` has the property `Red or blue?` with the examples `Red`, `Blue`. Answer `{ "Red or blue?": "blue" }`. Tool result: `The user answered: "Red or blue?"="blue"`. Reply: `blue`. 1 CLI start. |
| 4. Cancel | Passed | Wait open, then `session.cancel`. The turn rejects with `Cancelled.` after 5 ms. No pending wait, status `idle`, no file. The CLI is gone after 2.6 s, exit code 143 (it closes down on SIGTERM). |
| 5. No regression | Passed | `pnpm exec vitest run` in each package: `ai` 2,981 passed; `ai-sandbox` 1,159 passed; `ai-claude-code` 103 passed; `ai-harness` 2,590 passed. `test:lib` of `ai-codex`, `ai-opencode`, `ai-grok-build`, `ai-acp`, `ai-mcp`, `ai-sandbox-local-process`, `ai-harness-cli`: passed. `test:types` and `test:oxlint` of the four changed packages: passed. |

Tests with a fake `claude` [R, fake]: 9 in `packages/ai-claude-code/tests/live-turn.test.ts` (steer in a
tool call, late steer, approval, denial with a reason, question, cancel, no writable stdin, a CLI
that writes no message back, no live turn). 5 in `packages/ai-harness/tests/live-turn.test.ts` with a
mock adapter (steer, early steers, an adapter that takes none, request and answer, cancel). 2 in
`packages/ai-sandbox/tests/runner.test.ts`.

## The branch and the files

Branch `feat/live-turn-claude-code` in `~/sites/ai`: six local commits on `f18a309f1`. Not pushed. No
issue and no pull request. The last commit holds the prototype script: drop it before a pull request.

| Package | Files |
|---|---|
| `@tanstack/ai` | `src/activities/chat/middleware/live-turn.ts` (new), `src/adapter-internals.ts` |
| `@tanstack/ai-sandbox` | `src/runner.ts` (the option `onStdin` of `spawnNdjson`), `tests/runner.test.ts` |
| `@tanstack/ai-claude-code` | `src/adapters/live-turn.ts` (new), `src/adapters/text.ts`, `src/messages/prompt.ts`, `src/stream/sdk-types.ts`, `tests/live-turn.test.ts` (new), `prototype-live-turn/` (prototype only) |
| `@tanstack/ai-harness` | `src/commands.ts`, `src/session/base.ts`, `requests.ts`, `harness-session.ts`, `turn-parts.ts`, `turn.ts`, `tests/live-turn.test.ts` (new) |
| Docs | `docs/adapters/claude-code.md` (new section), `docs/harness/turn-control.md`, `docs/config.json`, `.changeset/live-turn-claude-code.md` |

`@tanstack/ai-sandbox` is a fourth package. The handoff named three. The adapter cannot keep the
stdin open without that option, and the option is 6 lines.

## How it works

- **The capability** (`live-turn.ts:35`): `onSteer(deliver)` returns a stop function, and
  `request({ kind, message, schema, signal })` returns a Promise of the answer. It is exported from
  `@tanstack/ai/adapter-internals`, not from the public index. It is optional on both sides.
- **`@tanstack/ai-harness`** (`turn-parts.ts:955`, `turn.ts:1249`): the middleware
  `harness:live-turn` provides the capability in `setup`. After the adapter calls `onSteer`, each
  queued steer goes to `deliver`, then one append commits its message and its join record
  (`turn-parts.ts:997`). `request` opens the live wait that MCP elicitation uses, under the new name
  `'adapter-request'` (`commands.ts:52`).
- **`@tanstack/ai-claude-code`**: with the capability, the permission tool of the MCP bridge waits
  for `request` (`text.ts:576`, `live-turn.ts:58,110`). On a writable stdin with no journal, the
  CLI runs with `--input-format stream-json --replay-user-messages`, and the stdin stays open
  (`text.ts:565,737`, `live-turn.ts:146`).

## How each open design point was settled

**The permission route: the documented MCP tool.** The MCP tool as `--permission-prompt-tool` waits
[R, real: 8 s for each call, one run]. `AskUserQuestion` arrives at the same tool, and
`updatedInput.answers` reaches the agent [R, real]. This route needs no input stream: it ran with
plain `-p` and a closed stdin [R, real]. The adapter had this tool already and answered `deny` at
once. Now it waits when a live turn exists. The `stdio` route is not used. Reasons: it is not in
`claude --help`, it needs a writable stdin, and the MCP route is a smaller change.

One limit came with this route: the CLI stops a tool call of an MCP server that sends no response
for 300 seconds. Message: `MCP server "tanstack" tool "approval_prompt" sent no response or progress
for 300s; aborting` [R, real]. The agent then ran the command again. The key `timeout` (ms) on the
server entry of `--mcp-config` removes the limit: a wait of 330 s passed with it [R, real]. The
adapter sets it to 24 hours when a live turn exists (`live-turn.ts:23`).

**A sandbox with no writable input stream.** Approvals and questions work, because the MCP route
needs no stdin [R, fake: a handle with `writableStdin: false`]. Steers do not: the adapter never
calls `onSteer`, and `@tanstack/ai-harness` keeps the steer for the next model call, as today
[R, fake and mock]. A journaled run takes no steers either: a later host cannot write to that stdin
[S, `text.ts:565`]. Without the capability, the argv and the stdin are as before [R, fake].

**Durability.** A wait that an adapter opens is a live wait in the memory of one host, the same as
an MCP elicitation. When the host stops: the next owner of the log ends a live wait that no promise
holds as `cancelled` (`state.ts:1757`, `endStaleWaits`) [S]. The turn runs again from its input
(crash recovery, from the guide that the earlier research read). That run starts a new CLI process. Without a session
id, the agent loses what it did before the stop [I]. Not run.

**Steer timing** [R, real, raw CLI with `--replay-user-messages`]:

- During a tool call: the CLI adds the steer at the next tool result. Two steers go in order. One
  `result`.
- With no tool call in progress, and at the start: the CLI ends the turn (`result` 1), then runs the
  steer as a new turn in the same process (`system init`, `result` 2).
- The CLI writes each message back with `isReplay: true` when the message goes into a turn. The
  adapter counts the messages that it wrote and the ones that came back. A `result` is the last one
  only when the counts are equal. The adapter drops an earlier `result`, so the stream has one
  `RUN_FINISHED` [R, fake].
- A steer that arrives after the last `result` waits in `@tanstack/ai-harness`. It gets a second
  model call, thus a second CLI process, as today [R, mock].

**The Claude session between turns: the session layer owns the id.** The adapter stays stateless:
it sends `claude-code.session-id` and takes `modelOptions.sessionId`. A plugin of about 20 lines
keeps the id in the thread (the earlier research ran it with a fake). Not built here. It is more
important now: the second CLI process of a late steer has only the flattened transcript [I].

## Results that the plan did not expect

1. `@tanstack/ai-harness` does not check a live answer against a JSON Schema: `'yes'` was accepted
   for `{ approved: boolean }` [R, mock]. The adapter checks the shape and denies a bad answer.
2. An approval shows as a wait of the kind `question`. `ask` builds only that kind. The view of
   `@tanstack/ai-harness` answers an `approval` item through `resolve`, which a live wait refuses
   [S, `view/reduce.ts:887`]. A real `approval` kind needs work in the view.
3. The transcript puts the steer after the reply (`tool`, `assistant: BRAVO`, `user: steer`) [R,
   real]. The engine store puts host messages after engine messages (`log.ts:3073`). The event
   stream has the correct order.
4. On local-process, `stdin.end()` never resolves after the process is gone [R: Node 24, a
   10-line script]. The first cancel test hung for this reason. The adapter does not await it.
5. On macOS, local-process gives the CLI no `USER`, and the real CLI answers `Not logged in`
   [R, real]. `localProcessSandbox({ passEnv: ['USER'] })` corrects it. A fake cannot show this.
6. The permission tool is now present in each turn of a live session. With the default
   `bypassPermissions`, the CLI does not ask before a tool. The cost is one bridge for each turn [S].
7. `turn.onJoin` does not run for a steer that goes to the adapter [S]. Usage of a dropped `result`
   is not in `RUN_FINISHED` [S].

## What comes next

**The Codex adapter.** The capability fits with no change [I]. `onSteer` maps to `turn/steer` with
`expectedTurnId`. `request` maps to the answer of `item/commandExecution/requestApproval` and
`item/tool/requestUserInput`. The adapter needs a JSON-RPC transport on `codex app-server`. The
option `onStdin` gives it the open stdin. Differences from Claude Code:

- Approvals travel on stdio, so a provider with no writable stdin gets no approvals and no steers.
- A steer with no active turn needs `turn/start`. The adapter must hold the turn id.
- The server names the turn, so no count of written and returned messages is necessary.

**The tool bridge fix (#2223).** The permission tool gets `tool_name`, `input` and `tool_use_id`
[R, real]. In `default` mode the CLI asks it before each tool that is not allowed. If that includes
the Tools of the bridge (`mcp__tanstack__<name>`), then an `ask` rule can wait there through the live
turn, with a tool call id, and no change to the bridge [I, not run]. The hooks of `permissions()` and
`durableTool` still do not run in the bridge. That part of #2223 stays.

**Before a pull request.** Drop the prototype commit (`pnpm test:knip` fails on its two files only
[R]). Add E2E coverage, which `CONTRIBUTING.md` requires. Run `pnpm test:pr`. Search the issues, then
open an issue for the capability first: it adds a contract to `@tanstack/ai`, and a live wait from an
adapter changes a design rule of `@tanstack/ai-harness`.

## Not verified

- The E2E suite and `pnpm test:pr`. Docker, Cloudflare and other providers. Windows.
- A host stop during a wait, and a run again after it. Source only.
- `AskUserQuestion` with `bypassPermissions`. The command reviewer of this session blocked that probe,
  and it was not run in another form.
- A wait longer than 330 s. A CLI older than 2.1.334. A multi-select question.
- Two or more steers through the adapter against the real CLI (raw CLI and mock only).
- Whether `total_cost_usd` of the last `result` includes an earlier turn of the same process.
- A Tool of the bridge behind the permission tool. The Codex mapping. `@cursor/sdk`.
- Whether the maintainers accept the contract, the export from `adapter-internals`, or the name
  `'adapter-request'`.

## Changes on this machine

- Node 24.22.1 installed with `nvm install` (the repository requires it). The default is unchanged.
- `pnpm install` and builds in `~/sites/ai`. No change to Cogwork code. This file is not committed.
- Scratch folder `$TMPDIR/live-turn-proto/`: the raw probes (`raw.mjs`, `mcp-route.mjs`) and the logs
  of the last runs (`final-*.log`, `approval-330s.log`).
