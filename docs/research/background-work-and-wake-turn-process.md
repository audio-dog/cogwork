# The Harness process: what its owner must give, and what ends with it

Part of [Background work, the wake turn and the mark Tool on each Harness](./background-work-and-wake-turn.md).
This part is for
[Prototype the Harness interaction module: one process across turns, requests, a daemon stop and the continuation](https://github.com/audio-dog/cogwork/issues/1735).

Labels: **[R]** ran, **[S]** read in source, **[I]** inference. The details and the log files are
in the findings of each Harness: [Claude](./background-work-probes/claude/FINDINGS-process.md),
[Codex](./background-work-probes/codex/FINDINGS-process.md),
[Cursor](./background-work-probes/cursor/FINDINGS-process.md).

## The rule

**The events between turns come from the connection to the process, not from a `chat()` call**
(HI-13). In each probe, one reader takes each message of the connection for the life of the process
[R]. A `chatStream` call takes the messages of its turn from that reader. A Harness adapter that
reads its process only in `chatStream` gets no end of a command, no report of a Monitor and no
request of a Subagent after a turn.

## What the owner gives the module

| What                                              | Claude (Claude Agent SDK)                                                                              | Codex (`codex app-server`)                                                                                                 | Cursor (`@cursor/sdk` in a child program)                                                        |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| The start and the end of an item, at each time    | `task_started`, `task_updated`, `task_notification`                                                    | `item/started` and `item/completed` of `commandExecution`; `turn/started` and `turn/completed` of the thread of a Subagent | The hook of the shell manager: the start of a shell, and `onComplete`. Not in the published SDK. |
| A second source of the list                       | `background_tasks_changed` (the full set)                                                              | `thread/backgroundTerminals/list` (experimental)                                                                           | `listBackground()` of the child program (the shells that the hook keeps)                         |
| A turn that the Harness started                   | `system/init` with no input                                                                            | None: Codex starts no turn                                                                                                 | None: the SDK starts no run                                                                      |
| A request when no turn runs (PO-05)               | `canUseTool` with the `agentID` of the Subagent [R]                                                    | A server request with the `threadId` of the Subagent [R]                                                                   | None seen: a Subagent runs in the turn of its parent                                             |
| The end of the process, as one event (PO-40)      | The stream of the SDK throws, with the exit code or the signal                                         | The end of stdout, and the exit of the process                                                                             | The end of the stdout of the child program                                                       |
| The stop of one item                              | `stopTask(taskId)`                                                                                     | `thread/backgroundTerminals/terminate` (experimental); `turn/interrupt` for a Subagent                                     | `shell.abort()` of the hook object                                                               |
| The stop of each item at a Stop                   | `interrupt` stops the turn and each Subagent. It does not stop a command: `stopTask` for each one [R]. | `turn/interrupt` stops the turn only. `thread/backgroundTerminals/clean` for the thread and for each Subagent thread [R].  | `run.cancel()` stops the turn and each Subagent. One call for each kept shell [R].               |
| A change of the Permission mode in a live process | `setPermissionMode(mode)`, for each mode [R]                                                           | A field of each turn [S, the transport ticket]                                                                             | A new process [S, HI-51]                                                                         |
| The id that the agent gives to the mark Tool      | The `task_id`                                                                                          | The `processId`. Below Full access it is not in `item/started`: the owner gets it from the list.                           | The shell id (the pid is a second id)                                                            |

Codex needs `capabilities.experimentalApi: true` at `initialize`. Without it, the three
`thread/backgroundTerminals` calls answer an error [R, `codex/out/raw-experimental-api.log`]. Then
the owner has no stop of one command, and a Stop does not end a command.

## What keeps a process (PO-31)

Each kind of background work is work of the Harness process, and it keeps the process:

| Kind       | Claude | Codex                                         | Cursor                                                            |
| ---------- | ------ | --------------------------------------------- | ----------------------------------------------------------------- |
| A command  | Yes    | Yes                                           | Yes, with the hook. On the published SDK it ends with the turn.   |
| A Monitor  | Yes    | Codex has none                                | The SDK has none                                                  |
| A Subagent | Yes    | Yes. It is a second thread on the connection. | It runs in the turn of its parent, so the turn keeps the process. |

A cron job of Claude Code (`CronCreate`, `ScheduleWakeup`) also lives only in the process [D, S].
No probe ran it.

## When the process ends

| How the process ends                      | Claude                                                                                           | Codex                                                                             | Cursor                                                                                                    |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| The end of the input, or `SIGTERM`        | Each command and each Subagent ends. No OS process stays. At `SIGTERM` the exit code is 143. [R] | Each command and each Subagent ends. The exit code is 0. No OS process stays. [R] | The child program must stop its shells itself. The SDK does not. With that stop, no OS process stays. [R] |
| `SIGKILL`, or a crash                     | **The commands stay as OS processes** [R].                                                       | **The commands stay as OS processes with parent 1** [R].                          | **The shell stays, and it completes** [R].                                                                |
| What the next process says about the loss | One `task_notification` for each task, with `reason: unfinished_at_resume`. The agent knows. [R] | The list is empty. After `SIGKILL` the thread has no item for the command. [R]    | Nothing. The agent replied that it does not know. [R]                                                     |

### What this means for the owner

1. **Prefer the end of the input, then `SIGTERM`.** Each Harness then ends its commands (on Cursor:
   the child program of Cogwork does it).
2. **After `SIGKILL` or a crash, "lost" is not true for a command.** The command continues with no
   owner. A process group does not find it: the shell of a Cursor agent is the leader of its own
   group, and a `SIGKILL` of the group of the app-server left the commands of Codex [R]. The list
   of Codex has no OS process id [R], and Claude Code gives none.
3. **So the owner needs the OS processes of an item before the process ends.** One way: at each
   `background.started`, the owner reads the child processes of the Harness process and keeps their
   ids. Then it can stop them when the process ends with no request, and "lost" is true. No probe
   ran this way [I].
4. **The force stop of HI-31** ends the process after 10 seconds. If it uses `SIGKILL`, point 2
   applies to each Stop that the Harness did not confirm.
5. **The reason of an end.** On Cursor, at the end of the input the child program reports each
   shell as stopped, and then the process ends. The list then has no lost item, but the item ended
   because the process ended. The owner must record which one it was: a Stop of the person, or the
   end of the process [R, `cursor/out/P-stdin.log`].
6. **The tool bridge of `@tanstack/ai-sandbox` ends with a `chat()` call,** and each Harness gets
   its MCP servers when the process or the thread starts. Each probe kept one bridge for the life
   of the process [R]. The MCP endpoint of the daemon (ADR 0058) has an address that stays, so the
   build does not have this problem.

## What ran from the decisions of the process owner

| Decision | Result                                                                                                                                                                                            |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PO-05    | A request of a background Subagent when no turn runs arrives, and the answer of the host reaches the Subagent [R, Claude and Codex]. The session has no wait for it: the module holds it (PO-60). |
| PO-22    | `setPermissionMode` of the Claude Agent SDK changes the mode in the live process: `default`, `plan` and `bypassPermissions` [R]. The process started with `allowDangerouslySkipPermissions`.      |
| PO-31    | See "What keeps a process".                                                                                                                                                                       |
| PO-40    | One `process.ended` fact is sufficient for the function: it derives each lost item, and which ones held the thread [R].                                                                           |
| PO-02    | No probe set a time limit on background work, and no Harness ended a command because of time in a run. The longest command of a run was 93 s. A long time did not run.                            |
