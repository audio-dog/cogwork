# Claude: the end of the process, and the calls on a live process

Part of [the findings for Claude](./FINDINGS.md).

Labels: **[R]** ran (the log file is in `out/`), **[S]** read in source, **[D]** read in docs,
**[I]** inference. "[R, no session]" is a run of `raw-wire.mjs`, which has no
`@tanstack/ai-harness` session.

## When the process ends

| How the process ends                 | What the SDK gives the host                                                                         | The background command                                                                         | The Subagent, and its command            | Log                      |
| ------------------------------------ | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------ |
| `SIGKILL`                            | The stream throws "Claude Code process terminated by signal SIGKILL". No task frame.                | **The OS process stays.**                                                                      | **The OS process of the command stays.** | `process-ends-kill.log`  |
| `SIGTERM`                            | The stream throws "Claude Code process exited with code 143".                                       | The CLI stops it first, and writes `task_notification` with `stopped`. The OS process is gone. | No frame. The OS process is gone.        | `process-ends-term.log`  |
| The end of the input, then `close()` | The stream ends. The process did not end in the 5 s after the end of the input; `close()` ended it. | No frame before the end of the stream. The OS process is gone.                                 | No frame. The OS process is gone.        | `process-ends-close.log` |

- The adapter writes one fact, `process.ended`, with the reason and the exit. The function of
  `shared/` derives the lost items from it, and it says which ones held the thread [R].
- After the end, a call on the `Query` fails: `stopTask` answers "Query closed before response
  received" [R, no session, `raw-kill.log`].
- The next message started a new process with `resume`. The new process wrote one
  `task_notification` for each lost task, with `status: stopped` and
  `reason: unfinished_at_resume`. The agent then said that the two were stopped [R].
- **After `SIGKILL`, the command of the agent continues as an orphan process, and Claude Code
  records it as stopped.** The owner of the process must stop the process group of the Harness when
  the process ends with no request. If not, "lost" is not true for a command.
- **Each kind of work ends with the process:** a command, a Monitor, a Subagent. Each one is a task
  in the CLI process. A cron job of the CLI (`CronCreate`, `ScheduleWakeup`) also lives only in the
  process (the SDK docs, and `ClaudeAdapterV2.ts` 7187–7189) [D, S]; the probe did not run it.

## `setPermissionMode`, and what `backgroundTasks()` is

- `setPermissionMode(mode)` changes the mode in the live process. The answer is `{ mode }`, and the
  CLI writes `system/status` with `permissionMode`. The next turn uses the mode [R, `set-mode.log`].
  The probe started the process with `allowDangerouslySkipPermissions`, so the change to
  `bypassPermissions` was permitted. A process that starts without it was not run.
- In plan mode, the CLI wrote the plan to a file in `~/.claude/plans/` of the person [R].
- `backgroundTasks(toolUseId?)` is the Ctrl+B of the terminal: it moves the tool calls that run to
  the background. It is not a read of the list (the ticket says "`backgroundTasks()` gives the
  list"). It answers `true` also when it moves nothing: a call 2 s after the start of a command
  moved nothing, because the CLI had not registered the task [R]. The list is the `task_*` frames
  and the `background_tasks_changed` level.

## What the owner of the process must give the module that computes the activity

1. **Each frame of the connection, at each time,** not only in a `chat()` call: `task_started`,
   `task_updated`, `task_notification`, `background_tasks_changed`, `system/init`, `system/status`,
   and the frames of a Subagent.
2. **The start of a turn that the CLI started,** with the task notifications before it, so that the
   module can start a wake turn in the session.
3. **`canUseTool` when no turn runs,** with the id of the Subagent (PO-05, PO-60).
4. **The end of the process,** with the exit code or the signal, as one event (PO-40).
5. **Calls:** `stopTask(taskId)`, `interrupt({ cancelQueued: true })`, `cancelAsyncMessage(uuid)`,
   `setPermissionMode(mode)`, and the end of the process (SIGTERM, then the process group).
