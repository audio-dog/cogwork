# Thread stream prototype: each case, and how it ran

Part of [the result note](./thread-stream-prototype.md). Labels: **[R]** ran, **[S]** read in
source, **[D]** read in docs, **[I]** inference. "The fake CLI" is
`packages/claude-code/src/fixtures/fake-claude-live.mjs`: it speaks the stream of the real
`claude` CLI, makes no model call, and gives a turn by a word in the message. "The scripted model"
is an adapter object in `packages/engine/src/thread-stream-fixtures.ts`.

Three kinds of proof are in the table:

- **Scenario:** the built desktop app on a new Data folder, with its daemon and the fake CLI
  (`packages/scenarios/src/thread-stream-*.scenario.mjs`).
- **Daemon test:** the stream service with a real host of `@tanstack/ai-harness` and the SQL store,
  in `packages/engine/src/thread-stream*.test.ts` (scripted model) and
  `packages/claude-code/src/thread-stream.test.ts` (the Claude Code adapter and the fake CLI).
- **Probe:** a script in `docs/research/thread-stream-probes/`.

| #   | Claim                                   | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Proof                                                                                               |
| --- | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 1   | The three calls                         | **Passed [R].** The list, the follow from a cursor and for the last _N_ turns, and the read of earlier turns are on the RPC contract, and the window uses them. The follow gives an event with its cursor, the state, and the end of the history. **The gap did not run:** with `keepLogRecords: 'all'` no gap comes [I]; the code that makes the `Gap` item is read in source                                                                                                                                                                           | Each Scenario; the daemon tests                                                                     |
| 2   | The fold of a real feed                 | **Passed on the fake CLI [R], with three faults that the list below has.** Text, reasoning, a tool call with its result, a user message, a steer that waits and is then delivered, an approval request and an agent question that open and get an answer, and an error. **Passed on the real CLI [R]** for text, a tool call with its result, a user message and an approval request                                                                                                                                                                     | `thread-stream.test.ts` of `claude-code`; Scenario `thread-stream-requests`                         |
| 3   | Live equals reload                      | **Passed [R].** A thread of 5 turns, written by two daemons: text, reasoning, a tool call, a Subagent, a fact of an adapter, a steer, a queued message, a change of the model, an error, and a turn that a host stop cut. It has no request and no attachment. Each side of the comparison is a read of a log that is complete. For each of its events as the cut position (more than 80), the fold of the cut and continued stream equals the fold from the start, with `deepStrictEqual` on the full timeline                                          | `thread-stream.test.ts` of the engine                                                               |
| 4   | A daemon stop during a turn             | **Passed [R].** The Scenario stops the daemon with `SIGKILL` when the window shows at least 8 of the 40 words. The desktop app starts a new daemon, and the window shows the rest. A test of the window with a fake protocol proves that the new call is `FollowThread` with `After` and the cursor of the fold (`layout-prototype-thread-stream.test.ts`). The final text is the fixed output, one time. The Scenario takes 16 seconds                                                                                                                  | Scenario `thread-stream-daemon-stop`                                                                |
| 5   | A window reload during a turn           | **Passed [R].** After the reload the window has no state. It opens the thread with its last 10 turns, shows the words that the log has, and follows the turn to its end                                                                                                                                                                                                                                                                                                                                                                                  | Scenario `thread-stream-window-reload`                                                              |
| 6   | A message that this window did not send | **Passed [R].** A second window sends a message. The first window shows the message, the words while they stream, and the full reply. A window also shows its own message only from the stream, so the two cases are one path                                                                                                                                                                                                                                                                                                                            | Scenario `thread-stream-second-window`                                                              |
| 7   | Earlier turns                           | **Passed [R].** A thread of 12 turns opens with turns 3 to 12. "Load earlier turns" gives turns 1 and 2 before them, and the control goes away. In the daemon test, a client that opens the last 1, 2, 3 or 4 turns and reads each earlier range gets the messages of a read from the start                                                                                                                                                                                                                                                              | Scenario `thread-stream-earlier-turns`; `thread-stream.test.ts` of the engine                       |
| 7b  | A fork (the input of 2026-12-17)        | **Passed in the daemon [R]; not in the window.** A thread with `forkOf: { threadId, at }` in the `metadata` of its index entry opens with its own turns. The read of earlier turns continues in the log of the parent at the fork point. The turn of the parent after the fork point does not show                                                                                                                                                                                                                                                       | `thread-stream-fork.test.ts`                                                                        |
| 8   | A fact of Cogwork in the timeline       | **Passed [R].** A `CUSTOM` chunk of the adapter in a turn, and an event of the Cogwork plugin between two turns (`ctx.emit`), are in the log, have cursors in the order of the log, and are in the fold on a new daemon. The plugin event shows as the line "The model changed to opus"                                                                                                                                                                                                                                                                  | `thread-stream-facts.test.ts`                                                                       |
| 9   | The list of threads                     | **Passed [R].** The first item is a snapshot. A turn gives a row with the status `running`, and its end gives a row with 1 turn and its tokens. The title and `metadata.cogwork.project` stay after the turn. In the window, a new thread shows in the list with its title, and three Scenarios open a thread from the list. No Scenario has an assertion on the Project                                                                                                                                                                                 | `thread-stream-facts.test.ts`; the Scenarios of the reload, the second window and the earlier turns |
| 10  | An attachment by reference              | **Passed [R], with the bytes in memory.** An image of 200,000 bytes gives a log of less than 20,000 bytes in total: the log has `harness-media:<id>`. The window sends a PNG, reads its bytes with `ReadThreadMedia`, and shows it. The prototype keeps the bytes in the memory of the daemon; the build needs two stores for them                                                                                                                                                                                                                       | `thread-stream-facts.test.ts`; Scenario `thread-stream-attachment`                                  |
| 11  | A Subagent                              | **Reported.** The events of a child _thread_ are not on the feed of its root: the reader gives only the events of the thread that the caller named [S]. A Subagent that runs _in a turn_ is on the feed: `SUBAGENT_STARTED`, each chunk of the child with `subagentRunId`, `SUBAGENT_FINISHED` [R], and the fold gives a `subagent` part [R]                                                                                                                                                                                                             | `package-probe.mjs facts`; `thread-stream.test.ts` of the engine                                    |
| 12  | A slow reader                           | **Passed [R].** A reader that waits 15 ms for each item, during two turns, gets the events of a read from the log, in the same order. The limit is in [the interface](./thread-stream-prototype-interface.md): one page of 500 records and one chunk that waits for its acknowledgement [S]                                                                                                                                                                                                                                                              | `thread-stream-facts.test.ts`                                                                       |
| 13  | The facts of a turn                     | **Passed on the fake CLI [R].** One row has the input, the count of operations, the status, the model `claude-code/haiku`, the tokens, a start that is not after the end, and a last position (the assertions of the test). After a host stop during the turn, the row has `operations: 2`, the status `completed`, and the tokens of the second operation. **Passed on the real CLI [R]:** three rows, each with its id, its two positions, its start, its end, its status, its model and its tokens; the turn that a host stop cut has `operations: 2` | `thread-stream.test.ts` of `claude-code`                                                            |

## The three faults of the fold on the feed of an adapter

Each one came from the first run of the fold on the Claude Code adapter. A scripted model did not
show them.

1. **Message ids that repeat change an earlier message.** The first fake CLI gave each process the
   message id `assistant-1`. Each turn starts a new process, so the reply of turn 3 went into the
   message of turn 1, and turn 3 had no reply. No error came. The real CLI gives ids that do not
   repeat (`msg_…`), so this is a rule for each adapter, and the fake CLI now follows it.
2. **A message with no part.** `REASONING_START` with an id of its own leaves an assistant message
   that has no part. The fold now drops such a message.
3. **A steer shows after the reply that it changed.** The feed order is: tool call, steer applied,
   tool result, text. The timeline order is: one assistant message with the tool call, the result
   and the text, and then the steer. `StreamProcessor` keeps one assistant message for a run. The
   prototype did not change this. The build must close the assistant message at
   `harness.input.applied`, or give the row of a steer its place by its cursor.

## What a host stop does to a reply

The log after a host stop has the events of the first operation, with no end. Then it has
`harness.operation.resumed`, and the same turn again from its start: the model gets the user message
and not the text that it wrote [R, `package-probe.mjs restart`]. So the fold removes the messages
of the first operation when it reads `harness.operation.resumed`. Without that rule the window
shows `w01 … w14 w01 … w40`.

A person sees this: the words of the reply go away, and the reply starts again at its first word.
With a real model, the second text is a different text. This is the behaviour of the recovery of
`@tanstack/ai-harness`. The Harness interaction module of ADR 0061 continues a turn in a different
way (PO-42 to PO-44), and the fold rule must follow what that module writes into the log.

## The three faults that a real daemon showed and a test did not

- **The CLI needs `node` on the `PATH`.** The Claude Code adapter of TanStack AI starts the CLI
  from a script that it runs with `node`. The instance of a Scenario had no `node`, and the turn
  ended with "sh: node: command not found". The timeline showed this as "The agent stopped", with
  the text of the error, so the error path of case 2 also ran in the app [R]. The test of the fake
  CLI has an assertion only on the row of the error, and not on its text.
- **A second window needs the preload script.** The desktop app has no control that opens a second
  window. The Scenario makes one in the main process.
- **Each turn of this adapter is a new CLI process with the full conversation as one prompt**
  ("Previous conversation: User: … Assistant: …") [R]. The adapter does not continue the session
  of the CLI. The Harness interaction prototype (#1735) keeps one process for a thread, so this is
  a fact of the adapter of TanStack AI and not of the design.

## The faults that a review of the code found

A review agent read the fold, the daemon and the window for faults, after the Scenarios passed. No
test of the prototype failed for one of these faults.

Corrected on the branch:

- **A run that ended with `RUN_ERROR` stayed open in `StreamProcessor`.** The fold made its line
  "The agent stopped" and did not give the chunk to `StreamProcessor`. A tool call of the next turn
  with no parent message then went into the message of the failed turn [R, by the review]. The
  fold now gives the chunk to `StreamProcessor` first.
- **A request of a turn that ran again after a daemon stop could not get an answer.** The service
  gave "can get an answer" only for a thread whose session it had opened, and the host continues a
  turn with no open session [S]. The service now opens the session of each thread that the host
  continued. No test asks a question in a turn that runs again.
- **The row of a turn could stay `running`.** The recovery of the package can end an input and
  start no operation for it; then no `harness.operation.finished` comes [S]. The projector now ends
  the row at `harness.input.settled`. The end time of a turn that failed after an earlier model
  call is now the time of the failure.

Not corrected. Each one is a rule for the build:

- **A fork that has no event of its own cannot continue after a lost socket.** After a read of
  earlier turns, the cursor of the fold is a cursor in the log of the parent, and `After` accepts
  only a cursor of the thread itself. The follow of a client must keep the cursor of the last event
  of the thread itself, and not the cursor of the last event that it folded [S].
- **A fork point in the middle of a turn gives a turn with no end.** The range of the parent then
  has the start of an operation and not its end, and it can have an input that no turn took in the
  range. The fork test has this: its fork point is the `harness.input.settled` event, one event
  before `harness.operation.finished`. The fork point must be the end of a turn, or the range must
  leave out what the fork point cut [S].
- **The projector and the range do not read the `thread` of a record.** The feed gives only the
  events of the thread itself. A record of a child thread in the same log would be in a range and
  not on the feed, and "the end of the history" would not come. The Harness of the prototype makes
  no child thread, so this did not run [S].
