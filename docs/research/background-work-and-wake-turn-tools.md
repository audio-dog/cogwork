# The mark Tool, the question Tool, and a Cogwork Tool below Full access

Part of [Background work, the wake turn and the mark Tool on each Harness](./background-work-and-wake-turn.md).
This part is also for
[Prototype the Cogwork Tool endpoint on each Harness](https://github.com/audio-dog/cogwork/issues/1730).

Labels: **[R]** ran, **[S]** read in source, **[I]** inference. Each probe gave the Tools to the
agent through the tool bridge of `@tanstack/ai-sandbox` or a custom tool of the SDK, not through
the MCP endpoint of the daemon (ADR 0058). The cases test what each Harness does, and that does not
depend on the wire.

## The mark Tool (`mark`, cases 5, 8 and 11)

The Tool has the input `{ id, mark }`, with `mark` one of `wait`, `needs-person` and `none`. It
does not block: it records the fact `background.marked` and returns (HI-62).

**On each Harness, the id that the agent gives matches an item of the list** [R].

| Harness | The id that the agent has                            | Where the agent gets it                                     | The same id in the list                                                                                                        |
| ------- | ---------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Claude  | The `task_id` (for example `bscz6fl33`)              | The tool result: "Command running in background with ID: …" | `task_started.task_id`                                                                                                         |
| Codex   | The `session_id` of `exec_command` (a number)        | The tool result: "Process running with session ID …"        | `item.processId`. Below Full access `item/started` has `processId: null`: the adapter reads `thread/backgroundTerminals/list`. |
| Cursor  | The shell id (a number). The agent also has the pid. | The SDK tells the agent the two                             | `shell.id` of the hook. The published SDK gives no item.                                                                       |

- **Codex gets the mark Tool** (HI-03, HI-62). A marked command gave the activity _working_ after
  the turn, in Full access and in Supervised [R]. The answer to "If no id matches" of the ticket:
  an id matches.
- With the mark `needs-person`, the activity is _waiting for a person_ [R, Claude]. That mark did
  not run on Codex and Cursor.
- The Tool ran in a later turn of the same process [R, Claude].
- A mark of a thread (TO-A5) is a fact of Cogwork with no Harness call: the function has the
  `thread` kind for it, and its test passes. The wake turn that follows ran on each Harness: on
  Claude Code as a message that Cogwork sends [R], on Codex and Cursor as the message of cases 7
  and 11 [R].

## The question Tool (`ask-person`, case 10)

| Harness | Result                                                                                                                                                                                                                  |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Codex   | In a thread that is not in plan mode, the call waited 330 s, and the answer reached the agent [R]. **This needs `tool_timeout_sec` on the `mcp_servers` entry.** With the default, Codex ends the call after 300 s [R]. |
| Cursor  | A custom tool of the SDK waited 330 s, and the answer reached the agent [R]. After 211 s the SDK sent `tool-call-started` again with the same `callId`: an adapter must ignore it.                                      |
| Claude  | Claude Code has its own tool (HI-48). The probe did not run a Cogwork question Tool on it.                                                                                                                              |

- The Codex flags `default_mode_request_user_input` and `send_message_to_user_async` were off in
  each run: the config of `thread/start` sets them to `false` [R].
- **A question of a person has no timer** (SP-12). So the `cogwork` entry of Codex needs a
  `tool_timeout_sec` that is very large. t3code sets 3900 s for its own server [S]. A value larger
  than 330 s did not run.
- During the wait, the turn stays open, the process stays, and the activity is _waiting for a
  person_ [R].

## A Cogwork Tool on Codex in each Permission mode (AM-04)

The request of Codex is `mcpServer/elicitation/request` [R]. The Tools of this case came from a
small MCP server of the probe with the name `cogwork`, because the tool bridge cannot send MCP
annotations [S, `@tanstack/ai-sandbox` `tool-bridge.ts` 181–187].

| Permission mode   | The Tool                         | Approval request to the adapter | Who answers                 |
| ----------------- | -------------------------------- | ------------------------------- | --------------------------- |
| Supervised        | Read-only (`readOnlyHint: true`) | No                              | —                           |
| Supervised        | Not read-only, open-world        | Yes                             | The person                  |
| Auto-accept edits | Not read-only, open-world        | Yes                             | The person                  |
| Auto              | Not read-only, open-world        | No                              | The reviewer agent of Codex |
| Full access       | Not read-only, open-world        | **Yes**                         | The adapter: it accepts     |

- **Full access differs from the ticket,** which expected no request. With the granular policy of
  ADR 0052, Codex sends the request for each Tool that is not read-only. The adapter must accept
  it with no person. t3code does this [S, `CodexAdapterV2.ts` 6968–6975]. With
  `approvalPolicy: "never"`, Codex sends none [R].
- **The message:** `Allow the cogwork MCP server to run tool "post_review"?`. The server name is
  the name of the `mcp_servers` entry. The `_meta` of the request has `tool_name`,
  `tool_description`, `tool_annotations` and `tool_params`, so an adapter can show the name of the
  Tool and its input [R].
- **In Auto,** the adapter gets `item/autoApprovalReview/started` and
  `item/autoApprovalReview/completed` with `decisionSource: "agent"` [R]. This answers SP-A5.
- **A Tool with no annotation counts as destructive and open-world** [S, `mcp_tool_call.rs`
  2805–2832]. A bridged Tool with no annotation caused a request in each mode that asks [R].

## What this gives the endpoint ticket

1. **Each Cogwork Tool must send its MCP annotations** (`readOnlyHint`, `destructiveHint`,
   `openWorldHint`). Without them, a read-only Tool such as `thread-read` asks the person on Codex
   below Full access.
2. **The Codex adapter accepts an elicitation for a Cogwork Tool in Full access,** and it shows it
   to the person in Supervised and in Auto-accept edits, with the name of the Tool from `_meta`.
3. **The `cogwork` entry of Codex needs `tool_timeout_sec`** for each Tool that waits for a person.
4. **On Cursor, with the sandbox of the SDK on, the SDK refuses each call to an MCP server,** and a
   custom tool of the SDK runs [R, `cursor/out/11-mcp-sdk-sandbox.log`,
   `cursor/out/11-sdk-sandbox.log`]. This is the known result of the child process ticket. SDK
   1.6.0 has `local.onToolApproval`, which did not run.
5. **A wait in a session shows with the kind `question`,** also for an approval request [R]. The
   patch rules name this as a candidate for a change to the contract. No case of this ticket needs
   it.
