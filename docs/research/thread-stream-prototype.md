# Prototype: the thread stream — a real thread in the app window, read by cursor

Date: 2026-12-17. Ticket: [#1728](https://github.com/audio-dog/cogwork/issues/1728). Branch:
`prototype/1728-thread-stream`. This branch does not merge.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. Versions:
`@tanstack/ai` 1.12.0, `@tanstack/ai-harness` 0.8.0, `@tanstack/ai-claude-code` 1.2.0 and
`@tanstack/ai-sandbox` 1.7.2 (each with the Cogwork patch), `@tanstack/ai-persistence` 1.2.0,
`effect` 4.2.1, Claude Code CLI 2.1.351. A **thread event** is one event of the session log of
`@tanstack/ai-harness` with its cursor. The **fold** is the one function that makes the timeline
from thread events (SS-52). A **Harness** is an external coding-agent CLI that Cogwork drives.

The parts of this note:

- [Each case, and how it ran](./thread-stream-prototype-cases.md), with the faults that the first
  runs and a review of the code found
- [The proposed interface](./thread-stream-prototype-interface.md)
- [For the other tickets](./thread-stream-prototype-for-other-tickets.md): the patches, the events
  that the reducer reads, where the code lives, and the points for the maintainers of TanStack AI

## Answer

**Yes.** One stream of thread events with cursors, and one fold on `StreamProcessor`, show a real
thread in the app window: live, after a daemon stop, and after a window reload, with the same
timeline in each case. Six Scenarios prove it in the built desktop app, and a property test proves
"live equals reload" for each cut position of a recorded thread. The components of the layout
prototype show the messages of the fold. One file of them needs a change before a real Harness
shows its tool calls (finding W1).

The decisions SS-50 to SS-60 hold. The runs forced these additions:

| Decision                 | What the prototype adds or changes                                                                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SS-51, the three calls   | The follow call gives one more item, `Carried`: an event before the window that the window needs. Today that is the `harness.input.accepted` of a user message. The bytes of an attachment need a fourth read call               |
| SS-30, the projector     | It writes a second derived table, one row for each input, so the daemon can find the carried events of a window                                                                                                                  |
| SS-52, the fold          | Four rules that `StreamProcessor` does not have: remove the messages of an operation that `harness.operation.resumed` names; take the time of a message from its event; drop a message with no part; make a row for each request |
| SS-51, a fork            | A cursor of a position in the log of a parent names the parent. The read of earlier turns continues there (ran in the daemon)                                                                                                    |
| SS-55, a gap             | With `keepLogRecords: 'all'` (SS-20) no gap can come. A log that lost records and has no snapshot does not open at all                                                                                                           |
| SS-56, the state         | The status of the package stays `running` while a request of a Harness adapter waits. "The thread needs the person" comes from the open requests, not from the status                                                            |
| SS-21, an attachment     | The package needs two more stores for the bytes, `artifacts` and `blobs`. The prototype uses the memory ones                                                                                                                     |
| The events of an adapter | A request must carry its kind, and its end must carry the answer. Each message id must be unique in the thread                                                                                                                   |

## What the prototype has

An earlier session on this ticket wrote the wire shapes, the fold, the projector, the stream
service and the property test. This session added the RPC calls, the daemon wiring, the Harness
definition, the window, the Scenarios, the fork, and the other tests.

| Part          | Files                                                                                                            | Content                                                                                                                    |
| ------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| The contract  | `packages/contracts/src/thread-events.ts`, `thread-rpc.ts`                                                       | The wire shapes, three read calls, one call for the bytes of an attachment, and six commands                               |
| The fold      | `packages/contracts/src/thread-fold.ts`, `thread-fold-events.ts`, `thread-timeline.ts`                           | `makeThreadFold`, `foldThreadEvents`, `withEarlierTurns`                                                                   |
| The daemon    | `packages/engine/src/thread-stream.ts`, `thread-list.ts`, `thread-turn-projector.ts`, `thread-store.ts`          | One host of `@tanstack/ai-harness` on the SQL stores of the log store prototype; the projector; the handlers of the calls  |
| The Harness   | `packages/claude-code/src/thread-harness.ts`                                                                     | The Claude Code adapter of TanStack AI, permission mode `default`. The adapter object keeps the CLI process of a turn      |
| The window    | `apps/desktop/src/renderer/src/store/layout-prototype-thread-*.ts`, `components/layout-prototype-thread-*.ts(x)` | The follow of a client, the list of threads, and a provider that gives the layout components a real thread                 |
| The Scenarios | `packages/scenarios/src/thread-stream-*.scenario.mjs`, `thread-prototype.mjs`                                    | Six Scenarios. The fixture now gives a Scenario the app, and an instance runs the fake CLI of the live turn                |
| The probes    | `docs/research/thread-stream-probes/`                                                                            | `package-probe.mjs` (the package alone), `claude-probe.mjs` (the adapter), `fold-bench.ts`, and the result of the real CLI |

Two shortcuts of the prototype: the tables of the Thread store are in the Control store file, and
not in `threads.db`; and each daemon has one Harness, and not one for each thread.

To run it: `pnpm --filter @cogwork/desktop build`, then
`pnpm --filter @cogwork/scenarios scenarios src/thread-stream-daemon-stop.scenario.mjs` (or one of
the five other files). The daemon tests:
`pnpm --filter @cogwork/engine exec vitest run src/thread-stream.test.ts src/thread-stream-facts.test.ts src/thread-stream-fork.test.ts`
and `pnpm --filter @cogwork/claude-code exec vitest run src/thread-stream.test.ts`.

## Numbers

All on one machine (macOS, Apple silicon, Node 22.23.1 for the scripts and the tests) [R].

| Measurement                                                           | Result                                                     | How                                                                                                                                                                                                                                       |
| --------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| From the open of a thread to the first paint of its last 10 turns     | 233 to 248 ms, in 6 runs                                   | Scenario `thread-stream-earlier-turns`: from the start of the step that opens the thread (the wait for its row, and the click) to the last user message. A thread of 12 short turns. The number includes the wait loop of the test driver |
| The fold of 1 MB of events (2,852 events, 62 turns, 124 messages)     | 6.9 ms                                                     | `fold-bench.ts`, the median of 7 runs. A turn has reasoning, three tool calls with a result of 2.5 KB each, and 20 text events                                                                                                            |
| The fold of the last 10 turns of that thread (460 events)             | 0.47 ms                                                    | The same script                                                                                                                                                                                                                           |
| One live event: `apply` and then `timeline`                           | median 0.004 ms, 99th percentile 0.012 ms, maximum 0.29 ms | The same script, for each of the 2,852 events                                                                                                                                                                                             |
| The Scenario of the daemon stop, from the start of the app to its end | 16 s                                                       | It includes 6 s for the lease of the log, and 6 s for the reply that runs again                                                                                                                                                           |

The fold is not a cost. The open time is the time of the calls and of the first render. The
measurement of a long thread in the store is in
[Measure the Thread store with a long thread and with eight threads that stream](https://github.com/audio-dog/cogwork/issues/1729).

## The real CLI

One run of the real `claude` CLI (2.1.351, model `haiku`) through the stream service, the SQL store
and the fold [R]. The test is `packages/claude-code/src/thread-stream-real-cli.test.ts`; it runs
only with `COGWORK_LIVE_CLAUDE_PROBE=1`. Its result is
`docs/research/thread-stream-probes/results/real-claude.json`.

- **A text turn:** the user message, and one assistant message with the text.
- **A tool call with an approval:** the CLI asked to write a file. The timeline had a
  `request_approval` row with the state "open", and the state of the thread had the request as one
  that can get an answer. After the answer "approved", the row was complete, the `Write` tool call
  had its result, and the reply came. In an earlier run the CLI ran `echo` with the `Bash` tool and
  asked nothing: that turn gave a tool call with its result and the text.
- **A host stop during a turn:** the third turn has one row with `operations: 2` and the status
  `completed`. The timeline has the reply one time, from its first line.

The rows of the three turns:

| Turn | Operations | Status    | Model               | Prompt tokens | Completion tokens | Start to end |
| ---- | ---------- | --------- | ------------------- | ------------- | ----------------- | ------------ |
| 1    | 1          | completed | `claude-code/haiku` | 33,919        | 6                 | 4.6 s        |
| 2    | 1          | completed | `claude-code/haiku` | 68,277        | 213               | 5.0 s        |
| 3    | 2          | completed | `claude-code/haiku` | 34,010        | 161               | 7.9 s        |

Four facts from this run:

- **The tokens of an operation that a host stop cut are not in the row.** The first operation of
  turn 3 has no tokens in the row: the row has only the tokens of the second operation. The cause
  is an inference from the probe of the package, where an operation that a stop cut writes no
  `harness.usage` [R, scripted model]. The provider counted the tokens of the two [I].
- **The model of the row is the name that the adapter gives** (`claude-code/haiku`). The model id
  of the provider (`claude-haiku-5-5`) is only in an event of the adapter, `claude-code.session-id`.
- **The tool call shows before its approval request.** The feed has `TOOL_CALL_START`, then the
  request, then the result. So the timeline has the tool card, then the approval card, and the
  result goes into the first one.
- **The CLI found no login until the adapter let it read the user settings**
  (`settingSources: ["user", "project"]`). With the default of the adapter, the reply was "Not
  logged in" as an assistant text, and the turn ended as `failed`.

## What the window could not show

The provider gives the layout components the messages of the fold with no change to the timeline,
the messages, the request cards and the composer. These are the places where a real thread did not
fit.

- **W1. A tool call of a real Harness does not show.** `toolCallOf` of the layout prototype accepts
  18 tool names of its scripts. A `Bash` call of Claude Code has a different name and form, and the
  timeline drops it with no error [S]. A `subagent` part does not show: the rows of the timeline drop that part type [S]. The
  build needs a card for a tool call that it does not know.
- **W2. "Load earlier turns" knows only a count of turns.** The component hides turns of a list
  that it has. A real thread does not have the earlier turns yet. The provider gives a hidden first
  message so that the control shows [R]. The build must give the control the value `hasEarlier`.
- **W3. An image of the composer is a blob URL, and the window cannot read it back** (the content
  security policy). The attachment now keeps its `File`. This is the one change to a
  component that shows a thread [R]. The shell, the provider of the list and the home composer
  also changed, to choose the new provider, to add the real threads, and to start a thread.
- **W4. No loading state.** A thread shows the text of an empty timeline until its history comes.
- **W5. These values are not on the stream, so they are empty:** how long a turn worked, the mark
  of a stopped or steered reply, the model of the thread, retry, rename, pin, snooze and settle. A
  message with a context chip, a citation or a reply target loses them when it is sent.
- **W6. A pending input shows after the reply that streams,** because it is not a message of the
  fold yet. The turn that runs then looks complete.

## Not done, and not verified

- **A gap** did not run (case 1).
- **A fork in the window.** It ran in the daemon. The window has no control that makes a fork.
- **A message of a Trigger.** A second window stands in for it. Both are "a message that this
  window did not send", and the window treats its own message in the same way [R].
- **A stop of the daemon with `SIGTERM` in the app.** The Scenario uses `SIGKILL`. The daemon tests
  stop the host with `host.close({ recoverable: true })`.
- **The Codex Harness and the Cursor Harness.** One Harness ran. The fold reads no event of one
  adapter, except the form of the answer schema of a request.
- **A real Subagent of Claude Code.** The Claude Code adapter of TanStack AI drops each message of
  a child (`parent_tool_use_id`) [S], so the timeline shows only the `Task` tool call.
- **The bytes of an attachment after a daemon stop.** They are in memory in the prototype.
- **More than one thread that streams,** and a thread with a large log, in the window.
- **`threads.db`.** The tables are in the Control store file.
- **The CLI and the Tools as clients of the fold.** Only the window and the tests use it.
- **The lint of the probe scripts** in `docs/research/thread-stream-probes/`. The other files of
  the prototype pass `oxlint` with no suppression.
