# Cursor (`@cursor/sdk`): background work, the wake turn and the mark Tool

PROTOTYPE, not for a pull request. This is the Cursor part of
[Prototype background work, the wake turn and the mark Tool on each Harness](https://github.com/audio-dog/cogwork/issues/1718).
The rules of the probe are in [`../README.md`](../README.md). This file is the index. The parts are
below.

Labels: **[R]** ran (with the log file in `out/`), **[S]** read in source (with the file and the
line), **[D]** read in docs, **[I]** inference.

## Versions

| Part                                 | Version                                           |
| ------------------------------------ | ------------------------------------------------- |
| `@cursor/sdk`                        | 1.6.0 (the newest). One raw run on 1.5.5.         |
| `@tanstack/ai`                       | 1.12.0, with the Cogwork patch, and with no patch |
| `@tanstack/ai-harness`               | 0.8.0, with the Cogwork patch, and with no patch  |
| `@tanstack/ai-sandbox`               | 1.7.2 (the probe does not use its patch)          |
| `@tanstack/ai-persistence`           | 1.2.0                                             |
| `@tanstack/ai-sandbox-local-process` | 1.0.1                                             |
| Node.js                              | 26.13.0 (the Node.js of the repository)           |
| Model                                | `default`                                         |
| Machine                              | macOS (darwin 25.5.0)                             |

The credential was a browser sign-in of the machine. No log and no file has a credential.

## The main result

1. **The published SDK has no background work that continues after a turn.** It gives no event for
   a background shell, and no call that lists or stops one. It stops each background shell when the
   run ends, and it does not tell the agent [R] `11-published.log`. See
   [the published SDK and the hook](./FINDINGS-sdk-and-events.md).
2. **t3code changes the SDK with a patch of `@cursor/sdk`.** The probe makes the same three edits in
   memory, when the child program loads the SDK ("the hook"). No file of `node_modules` changes.
3. **With the hook, each case of the ticket passed** through one `@tanstack/ai-harness` session.
   The one exception is case 11b: the SDK made no background Subagent.
4. **No case needs a new patch of a TanStack AI package.** The cases that have no steer and no
   question passed on the published packages with no patch [R] `no-patch-*.log`.
5. **The maintainer must choose** between a patch of `@cursor/sdk`, no background work after a turn
   on Cursor, and a Cogwork Tool that starts the background command. Each choice ran. See
   [the three choices](./FINDINGS-choices.md).

## The cases

One case is one process: `node real-cursor.mjs <case>`. Each case states the expected activity at
each step and asserts it (`ASSERT` lines). The log is `out/<case>.log`. "The hook" is the edit of
the SDK in memory.

| Case                                   | Result            | What occurred                                                        | Log                                                        |
| -------------------------------------- | ----------------- | -------------------------------------------------------------------- | ---------------------------------------------------------- |
| 11, published SDK                      | passed            | It shows the limit: no event, and the shell stops with the turn.     | `11-published.log`                                         |
| 11, with the hook                      | passed            | Start event, mark Tool, exit event with no turn, wake turn.          | `11.log`                                                   |
| 11, mark Tool on the tool bridge       | passed            | The mark Tool ran as a tool of the MCP server `tanstack`.            | `11-mcp.log`                                               |
| 11, SDK sandbox on, custom tool        | passed            | The shell, the mark Tool and the wake turn ran.                      | `11-sdk-sandbox.log`                                       |
| 11, SDK sandbox on, tool bridge        | failed (expected) | The SDK refused the MCP call. No mark.                               | `11-mcp-sdk-sandbox.log`                                   |
| 11, wake through `session.send`        | passed            | The same as case 11. The wake input has the id `wake-1`.             | `11-via-send.log`                                          |
| 11, the stop of one shell              | passed            | One shell stopped. The other one completed.                          | `11-stop-one.log`                                          |
| 11b, a Subagent                        | ran               | No background Subagent occurred. The Subagent ran in the turn.       | `11b.log`                                                  |
| 12, `cancel` only                      | passed            | It shows the problem: the steer ran as a new turn.                   | `12-baseline.log`                                          |
| 12, Stop in three steps                | passed            | The steer settled `aborted`. No turn started.                        | `12.log`                                                   |
| 12, real delivery                      | passed            | A Subagent ran, so `run.steer()` waited. The same result.            | `12-real.log`                                              |
| 12, Stop at the send, and 120 ms later | passed            | The SDK answered `revert_to_followup`.                               | `12-taken.log`, `12-taken-late.log`                        |
| 12, Stop after the SDK took the steer  | passed            | The steer joined the turn. It settled `aborted` with the turn.       | `12-delivered.log`                                         |
| 13                                     | passed            | The wake records, a wake during a turn, a wake that waits at a Stop. | `13.log`                                                   |
| 13, wake through `session.send`        | passed            | Each event has the input id that Cogwork made.                       | `13-via-send.log`                                          |
| 14                                     | passed            | The turn started in 1 ms. The shell continued.                       | `14.log`                                                   |
| 15, with the hook                      | passed            | One call stopped each shell. No wake started.                        | `15.log`                                                   |
| 15, published SDK                      | passed            | `run.cancel()` also ended the background shell.                      | `15-published.log`                                         |
| P, the end of stdin, SIGTERM           | passed            | The child program stopped its shell, then it ended.                  | `P-stdin.log`, `P-term.log`                                |
| P, SIGTERM, no stop of the shells      | passed            | The shell continued and completed.                                   | `P-term-nostop.log`                                        |
| P, SIGKILL (process, group)            | passed            | Only `process.ended` came. The shell completed.                      | `P-kill.log`, `P-kill-group.log`                           |
| Q                                      | passed            | `ask-person` waited 330 s. It did not run again after the split.     | `Q.log`                                                    |
| `background-tool` (choice 3)           | passed            | Published SDK, no hook. The agent used the Cogwork Tool.             | `background-tool.log`                                      |
| The same, one more run                 | passed            | A prompt for a BACKGROUND command: the agent used its shell tool.    | `background-tool-native-shell.log`                         |
| No patch: 11, 13, 14, 15, P            | passed            | The published TanStack AI packages. No live turn.                    | `no-patch-<case>.log`                                      |
| No patch: 13 through `send`, choice 3  | passed            | The same packages.                                                   | `no-patch-13-via-send.log`, `no-patch-background-tool.log` |

"No patch: 11" is two logs: `no-patch-11.log` and `no-patch-11-stop-one.log`. "No patch: P" is
`no-patch-P-kill.log`.

## The parts

- [The published SDK, the hook, the native events, the list, and the mark Tool](./FINDINGS-sdk-and-events.md)
- [The three choices for background work on Cursor](./FINDINGS-choices.md)
- [Stop with a steer in delivery, and the wake turn in the session](./FINDINGS-stop-and-wake.md)
- [The owner of the process, the end of the process, and the question Tool](./FINDINGS-process.md)
- [How to run, the files, how the runs went, and what the runs left on the machine](./FINDINGS-runs.md)

## Which patches each case needs

"No [R]" means: the case passed on the published packages of `/tmp/cw1718/published`, which have
no patch. In those packages `@tanstack/ai/adapter-internals` has no `getLiveTurn`, so a turn has no
steer and no question. Each log says in its first line which packages ran, and that the live turn
is absent.

| Case                                                    | `@tanstack/ai` and `@tanstack/ai-harness` patches    | A change to `@cursor/sdk`             |
| ------------------------------------------------------- | ---------------------------------------------------- | ------------------------------------- |
| 11 (the events, the list, the mark Tool, the wake turn) | No [R] `no-patch-11.log`                             | **Yes** (new)                         |
| 11, the stop of one shell                               | No [R] `no-patch-11-stop-one.log`                    | **Yes** (new)                         |
| 11b (a Subagent in the turn)                            | No [I]. The steer of the case: yes.                  | No                                    |
| 12 (Stop with a steer in delivery)                      | Yes (the live turn)                                  | No                                    |
| 13 (the wake turn, the two ways)                        | No [R] `no-patch-13.log`, `no-patch-13-via-send.log` | No                                    |
| 14 (a message while background work runs)               | No [R] `no-patch-14.log`. Its steer part: yes.       | **Yes** (new)                         |
| 15 (Stop)                                               | No [R] `no-patch-15.log`                             | **Yes** (new), for a shell that stays |
| P                                                       | No [R] `no-patch-P-kill.log` (one of the five)       | **Yes** (new)                         |
| Q (the question Tool)                                   | Yes (the live turn)                                  | No                                    |
| `background-tool` (choice 3)                            | No [R] `no-patch-background-tool.log`                | No [R]                                |

- **Each case that ran with no patch passed.** One part did not run there: the steer part of case
  14 (a steer does not stop a background shell). It needs the live turn, and the log says `NOT RUN`.
- The driver and the adapter work when `getLiveTurn` is `undefined` [R] the `no-patch-*.log`. Then
  the adapter takes no steer, and the handler of `ask-person` answers "No person is available to
  answer" [S] `cursor-child-tools.mjs` (not run).
- The patch of `@tanstack/ai-harness` adds the live turn only. `note` with `wake`, `definePlugin`,
  `send`, `cancelInput` and `cancel` are in the published package [S]
  `patches/@tanstack__ai-harness@0.8.0.patch`, and [R] the logs above.
- The repository also has a patch of `@tanstack/ai-sandbox` (`runner`). The probe adapter uses
  `sandbox.process.spawn` only, which is in the published package [R] `no-patch-11.log`.
- **A background shell of the SDK that continues after the turn needs a change to `@cursor/sdk`.**
  That is choice 1 of [the three choices](./FINDINGS-choices.md).

## Not run

- A background Subagent. The SDK did not make one in each run of `11b` and `raw-subagent.log`. The
  types have `isBackground` and `backgroundReason` [S] `tool-call-types.d.ts` 551–565.
- A Monitor. The SDK has no such tool in its types.
- The mark `needs-person`, and a mark by the pid.
- The terminal file as an event source with no change to the SDK (a file watch).
- `local.onToolApproval` of SDK 1.6.0, to let the tool bridge run with the sandbox of the SDK on
  [S] `options.d.ts` 418–429.
- Choice 3 with the sandbox of the SDK on, in a Subagent, and with a different model.
- A steer during compaction.
- The window in which the SDK took a steer and its answer is not at the adapter.
- A shell that ends during a later turn, and a shell that ends in the turn that started it.
- A second session on the same thread after a restart of the driver.
- Linux and Windows.
- The t3code patch itself on SDK 1.5.5. The probe has its own edits for the text of 1.6.0.
- `Q` ran one time, before the split of the files. Its log is from that run.
- Cases 12 and Q with no patch: they need the live turn.

## Surprises (each thing that differs from the expectation of the ticket)

1. **The SDK has no background shell event, no list and no stop call.** They exist only in the patch
   of t3code.
2. **The published SDK stops a background shell at the end of its run**, and it does not tell the
   agent [R] `11-published.log`, `raw-shell.log`.
3. **The tool result of a background command says `exitCode: 0`** when the command starts. It has
   no shell id.
4. **A steer does not stop the foreground command. It moves the command to the background** [R]
   `14.log`, `12-delivered.log`. With the hook, that command continues after the turn.
5. **A new turn and a steer do not stop a background shell** [R] `14.log`.
6. **The delivery of a steer is not always short:** 0.2 s to 4.7 s during a command, and 30 s to
   41 s while a Subagent ran.
7. **`run.cancel()` during `run.steer()` makes the SDK answer `revert_to_followup`.**
8. **A Subagent is not background work on the SDK.** It runs in the turn of its parent, and a Stop
   ends it [R] `11b.log`, `12-real.log`.
9. **`run.cancel()` does not end a kept shell,** and the end of the child program does not end it
   [R] `15.log`, `P-term-nostop.log`.
10. **After a SIGKILL of the child, the shell continues and completes** [R] `P-kill.log`.
11. **The session has no wake mark in its events,** and `note()` returns no input id. The wake
    through `session.send` removes this problem [R] `13-via-send.log`.
12. **The command line of the OS process does not have the command.** A check of the OS process
    needs the pid from the SDK [R] `15.log`.
13. **`defineHarness({ plugins })` takes a function,** not a list.
14. **The SDK sends `tool-call-started` two times for one long tool call** (after 211 s) [R] `Q.log`.
15. **SDK 1.6.0 has `local.onToolApproval`** [S] `options.d.ts` 418–429. Not run.
16. **`snapshot().activeOperations` includes a turn that waits in the queue** [R] `13.log`.
17. **After a cancel, the SDK sends no `tool-call-completed` for a `task` call** [R] `12-real.log`.
18. **The SDK writes its terminal files below the home folder of the person.** See
    [what the runs left on the machine](./FINDINGS-runs.md).
19. **The receipt of a wake through `session.send` is `queued`, not `accepted`, during a turn** [R]
    `13-via-send.log`.
20. **With the Cogwork Tool present, the agent used the background mode of its shell tool in 3 of 5
    runs** when the prompt asked for a "BACKGROUND command". That command stopped with the turn [R]
    `background-tool-native-shell.log`.
