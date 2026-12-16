# Codex: the native events of background work, and the mark Tool

A part of [the Codex findings](./FINDINGS.md). Labels: **[R]** ran (the log file is in `out/`),
**[S]** read in source (file and line), **[D]** read in docs, **[I]** inference.

## The native event, the entry of the list, and what is missing

"The thread of the session" is the Codex thread that `thread/start` made. Each row is [R]; the log is
in the last column.

| The native event or call                                                                        | The ids                                                                                                                                                                       | The entry of the list                                               | What is missing                                                                                                                     | Log                        |
| ----------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `item/started`, item `commandExecution`, thread of the session                                  | `item.id` (`call_…`); `item.processId` (a number as a string); `turnId`; `item.source` (`unifiedExecStartup`)                                                                 | Starts a `command` entry. The id is the `processId`.                | No event says "this command is in the background now". The item stays `inProgress`.                                                 | `background-wake.log`      |
| The same, when Codex asks for an approval of the command                                        | `item.processId` is `null`, `item.source` is `agent`                                                                                                                          | Starts a `command` entry. The id is the item id.                    | No later notification of the item gives the `processId` before the command ends. Only the list of Codex has it.                     | `mark-supervised.log`      |
| `turn/completed`, thread of the session                                                         | `turn.id`                                                                                                                                                                     | Each `command` entry that stays is background work.                 | `turn.items` has no item that runs.                                                                                                 | `background-wake.log`      |
| `item/commandExecution/outputDelta`                                                             | `itemId`, `turnId`                                                                                                                                                            | None. It also comes after the turn.                                 | —                                                                                                                                   | `background-wake.log`      |
| `item/completed`, item `commandExecution`                                                       | The same `item.id` and `processId`; `status` `completed` or `failed`; `exitCode`; `aggregatedOutput`; the `turnId` of the turn that STARTED the command, also after that turn | Ends the entry: `completed` (exit code 0), `failed`, or `stopped`.  | No cause of a stop. The exit code is 143 after `clean` and -1 after `terminate`. The adapter must keep the ids that it stopped.     | `mark.log`, `stop-all.log` |
| `thread/backgroundTerminals/list`                                                               | `itemId`, `processId`, `command`, `cwd`                                                                                                                                       | A second source. It gives the `processId` of an item id.            | `osPid`, `cpuPercent` and `rssKb` are always `null`. The list has each command that runs, also the command that the turn waits for. | `stop-all.log`             |
| `thread/backgroundTerminals/terminate` with `threadId`, `processId`                             | Answers `{ terminated: true }`                                                                                                                                                | Stops ONE command. Its `item/completed` comes at once.              | Experimental.                                                                                                                       | `mark.log`                 |
| `thread/backgroundTerminals/clean` with `threadId`                                              | Answers `{}`                                                                                                                                                                  | Stops each command of ONE thread.                                   | A Subagent thread needs its own call. Experimental.                                                                                 | `stop-all.log`             |
| `item/started` and `item/completed`, item `collabAgentToolCall`, tool `spawnAgent`              | `receiverThreadIds[0]`: the thread id of the Subagent (only in `item/completed`); `agentsStates`; `prompt`                                                                    | Names the thread of the Subagent.                                   | No later item in the thread of the session says that the Subagent ended.                                                            | `subagent.log`             |
| `turn/started` with the `threadId` of the Subagent                                              | `turn.id`; `turn.rootTurnId` is the turn of the parent                                                                                                                        | Starts a `subagent` entry. The id is the thread id of the Subagent. | No `thread/started` comes for the thread of a Subagent.                                                                             | `subagent.log`             |
| `item/*` and `thread/status/changed` with the `threadId` of the Subagent                        | `status.type` `active` (with `activeFlags: ["waitingOnApproval"]`) or `idle`                                                                                                  | None. The last `agentMessage` item is the text of the report.       | A command of a Subagent is not an entry of the list in this probe.                                                                  | `subagent-approval.log`    |
| `turn/completed` with the `threadId` of the Subagent                                            | `turn.status`: `completed`, `interrupted`, `failed`                                                                                                                           | Ends the entry: `completed`, `stopped`, `failed`.                   | Codex starts no turn in the parent.                                                                                                 | `subagent.log`             |
| A server request with the `threadId` of the Subagent, with no turn in the thread of the session | `threadId` and `turnId` of the Subagent, `itemId`                                                                                                                             | `request.opened`, then `request.closed` at the answer.              | The session has no turn that can hold the wait. The owner of the process must hold it.                                              | `subagent-approval.log`    |
| The end of the stdout of the process                                                            | The exit code or the signal of the process                                                                                                                                    | `process.ended`: each `command` and `subagent` entry is lost.       | No notification names the lost items. After SIGKILL the commands stay as OS processes.                                              | `process-end-sigkill.log`  |

Not seen in a run:

- **A command with no `item/completed`.** t3code says that Codex can end a turn with no
  `item/completed` for a command whose shell exited (`CodexAdapterV2.ts` 3421–3425, with a reference
  to `openai/codex#53488`) [S]. Then t3code compares its items with the list of Codex. The probe did
  not see that case.
- **A Monitor.** Codex has no event for one. A command is the only kind of that type.

## The mark Tool on Codex

**An id matches. It is the `session_id` of `exec_command`.**

- The agent knows one id of a command that runs: the `session_id`. The result of `exec_command` has
  the text `Process running with session ID <number>`
  (`.repos/codex/codex-rs/core/src/tools/context.rs` 602 [S]). "Terminal tools expose the
  unified-exec process ID as `session_id`" (`core/src/tools/handlers/unified_exec.rs` 30 [S]).
- That number is the `processId` of the `commandExecution` item and of
  `thread/backgroundTerminals/list` [R, `mark.log`]. In eight runs, the agent gave that number each
  time [R, `mark.log`, `mark-supervised.log`, `no-patch-mark.log`, the five `*process-end-*.log`].
- In Full access, `item/started` has the `processId`, so the entry of the list can have that id
  [R, `mark.log`].
- Below Full access, Codex asks for an approval of the command. Then `item/started` has
  `processId: null`. The adapter must call `thread/backgroundTerminals/list` to get the `processId`
  of the item id [R, `mark-supervised.log`]. The function `commandOf` of
  `codex-background-observer.mjs` does this.
- The agent does not get the item id (`call_…`) in a tool result [I].
- So a background command on Codex can hold the thread: a marked command gives the activity
  _working_ [R, `mark.log`].
- The mark `needs-person` and a mark of a thread (TO-A5) did not run on the real CLI.
