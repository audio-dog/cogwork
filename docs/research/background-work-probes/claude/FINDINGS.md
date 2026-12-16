# Claude: background work, the wake turn and the mark Tool

Part of [the result note](../../background-work-and-wake-turn.md).

Labels: **[R]** ran (the log file is in `out/`), **[S]** read in source, **[D]** read in docs,
**[I]** inference. "[R, no session]" is a run of `raw-wire.mjs`, which has no
`@tanstack/ai-harness` session.

## Versions

| Part                             | Version                           |
| -------------------------------- | --------------------------------- |
| Claude Code CLI                  | 2.1.347                           |
| `@anthropic-ai/claude-agent-sdk` | 0.3.347                           |
| `@tanstack/ai`                   | 1.12.0                            |
| `@tanstack/ai-harness`           | 0.8.0                             |
| `@tanstack/ai-claude-code`       | 1.2.0 (only `translateSdkStream`) |
| `@tanstack/ai-sandbox`           | 1.7.2 (only the tool bridge)      |
| Model                            | `haiku` (`claude-haiku-5-5`)      |
| Node.js                          | 26.13.0                           |

Each case ran two times: on the patched packages that Cogwork installs (`out/<case>.log`), and, for
the cases that need no live turn, on the published packages with no patch
(`out/no-patch-<case>.log`).

## The probe

- `claude-connection.mjs`: the connection to the Claude Code process of one thread. It keeps one
  `query()` of the SDK, with an input that stays open. Thus one process runs each turn of the
  thread. One reader takes each frame, during a turn and between turns.
- `claude-background-probe-adapter.mjs`: a text adapter on `BaseTextAdapter`. Each `chatStream` call
  runs one turn on the connection of its thread.
- `real-claude.mjs`: the driver. The cases are in the four `claude-cases-*.mjs` files.
  `openThread` of `claude-probe-thread.mjs` is a small form of the module of HI-10: it has the
  session, the adapter, and the recorded facts. Each check reads the activity from
  `shared/background-work.mjs`.
- `run-all.mjs`: it runs each case and writes `out/<case>.log`.
- `raw-wire.mjs`: the frames of the SDK with no session.

The adapter starts the CLI with `child_process.spawn`, not with `sandbox.process.spawn`. Thus it has
the process id and the true exit of the process (PO-21).

## The cases

| Case of the ticket                             | Result | What occurred                                                                                                                                                                                                                                                                                       | Log                                              |
| ---------------------------------------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1. A Bash call in the background               | Passed | The turn ended with the reply `STARTED`. The command was in the list, and the activity was _idle_. After 15 s the CLI started a turn with no input. The adapter kept its frames, the host started a wake turn in the session, and the session got the reply `ENDED`. One process ran the two turns. | `bash.log`, `bash-wake-via-send.log`             |
| 2. A Subagent in the background                | Passed | After the turn, the activity was _working_ and the status of the session was `idle`. The frames of the Subagent came when no turn ran (3 frames). The end of the Subagent started a wake turn.                                                                                                      | `subagent.log`                                   |
| 3. A Monitor that reports more than one time   | Passed | The Monitor reported 2 times while it ran, and each report started a wake turn. Its end started a third wake turn.                                                                                                                                                                                  | `monitor.log`                                    |
| 4. The list, and the stop of one item          | Passed | The list had two commands, and the level of the SDK had the same two ids. `stopTask` ended one item, and its OS process. The other one continued. No wake turn started. **`backgroundTasks()` does not give the list:** it moves the tool call that runs to the background.                         | `list-stop.log`                                  |
| 5. The mark Tool                               | Passed | The agent gave the id `bscz6fl33` of the tool result of its Bash call. That id is the `task_id` of the item. With the mark `wait`, the activity was _working_ after the turn. With `needs-person`, it was _waiting for a person_. The Tool also ran in a later turn of the same process.            | `mark.log`                                       |
| 6. The process ends while background work runs | Passed | See [the end of the process](./FINDINGS-process.md).                                                                                                                                                                                                                                                                        | `process-ends-kill.log`, `-term`, `-close`       |
| 12. Stop with a steer in delivery              | Passed | See [Stop with a steer in delivery](./FINDINGS-session.md). The steer did not run, and it settled as `aborted`. No change to the contract.                                                                                                                                                                                 | `stop-with-steer.log`, `stop-after-steer.log`    |
| 13. The wake turn in the session               | Passed | See [the wake turn in the session](./FINDINGS-session.md).                                                                                                                                                                                                                                                                 | `bash.log`, `wake-message.log`, `wake-queue.log` |
| 14. A message while only background work runs  | Passed | The session accepted the message (not queued). The first text came after 0.7 s. The command continued, and its end started a wake turn 28 s later.                                                                                                                                                  | `message.log`                                    |
| 15. Stop                                       | Passed | The Stop ended the turn, the command and the Subagent. No OS process of them ran after it. No wake turn started. The process of the CLI stayed. **`interrupt` alone stops the turn and the Subagent, and it does not stop a background command.**                                                   | `stop-all.log`, `stop-all-interrupt-only.log`    |
| TO-A5. A wake turn that Cogwork starts         | Passed | With no turn of the CLI to take, the adapter sent the text of the wake turn as a message. The agent replied to the report.                                                                                                                                                                          | `wake-message.log`                               |
| PO-22. `setPermissionMode`                     | Passed | One process ran four turns: `bypassPermissions` (no request), then `default` (a request for the command), then `plan` (no file; the agent called `ExitPlanMode`), then `bypassPermissions` again.                                                                                                   | `set-mode.log`                                   |
| PO-05. A request when no turn runs             | Passed | A Subagent in the background asked for a command 11 s after the turn of its parent ended. `canUseTool` gave the request with the `agentID` of the Subagent. The host answered, and the Subagent made the file.                                                                                      | `subagent-request.log`                           |

## The parts

- [The native events, the list, and the mark Tool](./FINDINGS-events.md)
- [The wake turn in the session, and Stop with a steer in delivery](./FINDINGS-session.md)
- [The end of the process, `setPermissionMode`, and what the owner of the process must give](./FINDINGS-process.md)

## Which patches each case needs

| Cases                                                                                  | Patches                                                                                                    |
| -------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1, 2, 3, 4, 5, 6, 13, 14, 15, TO-A5                                                    | **None.** Each one passed on the published packages (`out/no-patch-*.log`, `liveTurn: absent`).            |
| 12 (the steer), PO-22 (the request in `default` mode), PO-05 (the request of the turn) | The two patches that exist: `@tanstack/ai` and `@tanstack/ai-harness`. No new patch, no change to a patch. |

The request of a Subagent when no turn runs does not use the live turn: the adapter gives it to the
host with a callback. `@tanstack/ai-claude-code` gives only `translateSdkStream`, and
`@tanstack/ai-sandbox` gives only the tool bridge; the probe needs no patch of them.

## Not run

- **A message of the person at the moment when the CLI starts a turn by itself.** The adapter takes
  the first `init` after a prompt as the turn of that prompt. If the CLI starts its own turn in that
  moment, the frames of the two turns go to one turn of the session [I]. The module can prevent it:
  it is the one writer, and it can start the wake turn before it sends a later message.
- **Two Monitors at the same time.** See [what is missing](./FINDINGS-events.md).
- **A Monitor with a mark.** The mark Tool ran for a command.
- **A cron job of the CLI** (`CronCreate`, `ScheduleWakeup`).
- **`setPermissionMode("bypassPermissions")` in a process that started without
  `allowDangerouslySkipPermissions`.**
- **A steer with a file.**

## Surprises

1. `backgroundTasks()` is not a read of the list.
2. `interrupt` stops a Subagent in the background, and it does not stop a background command.
3. After `SIGKILL`, the commands of the agent continue to run.
4. Claude Code 2.1.347 refuses a foreground command of the form `sleep 41; echo X` ("Blocked: sleep
   41 followed by: echo …. To wait for a condition, use Monitor"). The probe uses
   `python3 -c 'import time; time.sleep(41)'` for a long foreground command [R].
5. An approval request of the adapter shows in the session as a wait of the kind `question`
   (`harness.wait.opened`). The patch rules name this as a known candidate for a change.
6. `setPermissionMode` changes each mode in the live process, not only plan mode.
