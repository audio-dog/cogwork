# Codex: the owner of the Harness process

A part of [the Codex findings](./FINDINGS.md). Labels: **[R]** ran (the log file is in `out/`),
**[S]** read in source (file and line), **[D]** read in docs, **[I]** inference.

## What the owner of the Harness process must give the module that computes the activity

The events between turns come from the connection to the process, not from a `chat()` call. In the
probe, one observer reads each message of the connection for the life of the process
(`trackBackground` in `codex-background-observer.mjs`).

**At the start**

- `initialize` with `capabilities.experimentalApi: true`. Without it,
  `thread/backgroundTerminals/list`, `terminate` and `clean` answer an error
  [R, `raw-experimental-api.log`; `app-server-protocol/src/protocol/common.rs` 800–813 [S]].

**The notifications to read, at each time**

- Thread of the session: `turn/started`, `turn/completed`; `item/started` and `item/completed` of
  `commandExecution` and of `collabAgentToolCall`.
- Each other thread of the connection (a Subagent): `turn/started`, `turn/completed`,
  `item/completed` of `agentMessage`, `thread/status/changed`.
- `serverRequest/resolved`.
- The end of stdout, and the exit code or signal of the process.

**The server requests to answer when no turn runs**

- `item/commandExecution/requestApproval`, `item/fileChange/requestApproval`,
  `item/permissions/requestApproval`, `mcpServer/elicitation/request`, `item/tool/requestUserInput`,
  each with the `threadId` of a Subagent [R for the first one, `subagent-approval.log`; the others
  [I]]. The session has no turn for the wait, so the answer does not need the live turn
  [R, `no-patch-subagent-approval.log`].

**The calls**

- `thread/backgroundTerminals/list` with `threadId` (and `cursor`): the second source, and the
  `processId` of an item id.
- `thread/backgroundTerminals/terminate` with `threadId` and `processId`: the Stop of one command.
- `thread/backgroundTerminals/clean` with `threadId`, for the thread of the session and for each
  Subagent thread: the Stop of each command.
- `turn/interrupt` with the `threadId` and the `turnId` of a Subagent: the Stop of a Subagent.
- `thread/resume` in a new process after the process ended.

**The facts that the owner gives the module**

- `background.started { id, kind, label }` and `background.ended { id, outcome }`, with one more
  field: the item ended after the turn that started it. Only then the report starts a wake turn.
- `background.ended` with `outcome: "stopped"` for each id that the owner stopped. The owner must
  keep those ids, because the notification of Codex has no cause.
- `request.opened` and `request.closed` for a request that comes with no turn.
- `process.ended { reason }`.
- A function that gives the entry of a command for the `session_id` that the agent gives to the mark
  Tool.

**At the end of the process**

- Prefer the end of stdin, or SIGTERM: Codex then ends each command
  [R, `process-end-stdin.log`, `process-end-sigterm.log`; `core/src/session/handlers.rs` 566–569
  [S]].
- After SIGKILL, or a crash, the commands stay as OS processes with parent 1. The list of Codex has
  no OS process id (`app-server/src/request_processors/thread_processor.rs` 2690–2698 sets
  `os_pid: None` [S]). So the owner must find the child processes of the app-server itself, before it
  sends SIGKILL [I].

**Each kind of work that ends with the process (PO-31)**

| Kind                    | The end of stdin, SIGTERM                                 | SIGKILL, or a crash                                          |
| ----------------------- | --------------------------------------------------------- | ------------------------------------------------------------ |
| A turn                  | ends [I]                                                  | ends: the adapter fails the turn [R in the transport ticket] |
| A request that waits    | ends [I]                                                  | ends [I]                                                     |
| A background command    | ends, also as an OS process [R]                           | Codex loses it. The OS process STAYS [R].                    |
| A Subagent              | ends: its turn is `interrupted` after `thread/resume` [R] | ends: its turn is `interrupted` after `thread/resume` [R]    |
| A command of a Subagent | ends, also as an OS process [R]                           | Codex loses it. The OS process STAYS [R].                    |

After `thread/resume` in a new process, `write_stdin` to the old `session_id` answers
`Unknown process id` [R, `process-end-sigkill.log`]. Codex does not start the lost work again: the
list is empty, and the turn of the Subagent stays `interrupted` [R, the four `process-end-*.log`].

The same result came on the published packages with no patch [R, `no-patch-process-end-sigkill.log`].
