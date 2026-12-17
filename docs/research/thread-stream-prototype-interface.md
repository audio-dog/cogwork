# Thread stream prototype: the proposed interface

Part of [the result note](./thread-stream-prototype.md). The words **module**, **interface**,
**seam**, **adapter**, **depth**, **leverage** and **locality** are the words of the
`/codebase-design` skill. Labels: **[R]** ran, **[S]** read in source, **[I]** inference.

The prototype has two modules that a client knows. Each one is deep: a caller learns few names, and
much behaviour is behind them.

## Module 1: the read calls of a thread

**Seam:** the RPC contract of Cogwork (`packages/contracts/src/thread-rpc.ts`). The window, the CLI
and a Tool are callers. The daemon is the one adapter. The host of `@tanstack/ai-harness` is behind
the seam, and no caller sees a type of that package except the chunk of an event.

```ts
WatchThreads(): Stream<ThreadListItem, ThreadFailure>
FollowThread({ threadId, start }): Stream<ThreadFollowItem, ThreadFailure>
ReadEarlierThreadTurns({ threadId, before, turns }): ThreadEarlierTurns   // error: ThreadFailure

type ThreadCursor = string & Brand<"ThreadCursor">   // a client keeps it and gives it back; it reads nothing in it

type ThreadEvent = {
  cursor: ThreadCursor
  threadId: ThreadId        // the thread that has the event in its log: the thread, or the parent of a fork
  operationId: string       // the operation of the package, or "session" for an event between turns
  chunk: { type: string; [key: string]: unknown }   // one chunk of `@tanstack/ai`, as the log has it
}

type ThreadFollowStart =
  | { _tag: "After"; cursor: ThreadCursor }     // a client that has a fold: after a daemon restart
  | { _tag: "LastTurns"; turns: number }        // a client with no state: a new window, a reload

type ThreadFollowItem =
  | { _tag: "Start"; after: ThreadCursor; hasEarlier: boolean }
  | { _tag: "Carried"; event: ThreadEvent }
  | { _tag: "Event"; event: ThreadEvent }
  | { _tag: "State"; state: ThreadState }
  | { _tag: "HistoryEnd" }
  | { _tag: "Gap"; reason: "truncated" | "evicted" }

type ThreadState = { status: "idle" | "running" | "requires_action"; answerableRequests: string[] }

type ThreadEarlierTurns = {
  carried: ThreadEvent[]; events: ThreadEvent[]; after: ThreadCursor; hasEarlier: boolean
}

type ThreadListItem =
  | { _tag: "Snapshot"; threads: ThreadSummary[] }
  | { _tag: "Changed"; thread: ThreadSummary }
  | { _tag: "Removed"; threadId: ThreadId }
```

**What a caller must know** (this is the interface, more than the types):

- `After` is exclusive. The first event has the next position. A call with the cursor of the last
  event that a client folded gives no event twice and loses none [R].
- `LastTurns` gives `Start` first. `Start.after` is the `before` of the first read of earlier turns.
- A `Carried` event is before the window and the events of the window need it. Today it is only
  the `harness.input.accepted` of an input that a turn of the window took, or that no turn took
  yet. A client folds it with `carry`. It never continues from the cursor of a carried event [R].
- `State` comes one time at the start, and one time after each event that can change it. It is the
  value of now, and it is not in the log (SS-56).
- `HistoryEnd` comes one time, after the last event that the log had when the call started. The
  package has no such mark on its feed, so the daemon reads the head of the log first and compares
  positions [R].
- `Gap` ends the stream. The client drops its fold and opens the thread again. With
  `keepLogRecords: 'all'` (SS-20) no gap can come [I]. A log that lost records and has no snapshot
  did not open: the call failed with `ThreadFailure` ("Log is truncated"). This ran one time in
  the session, with a test that is not on the branch. The reader of the package has a path for a
  `truncated` gap [S]; it needs a snapshot to reach it [I].
- A cursor is opaque. The daemon puts the thread into the cursor of a position in the log of a
  parent (`"41@<parent id>"`), because two logs can have the same position [R]. A client never
  compares two cursors.
- The stream does not continue after a lost socket. The client calls again with `After`.
- `ReadEarlierThreadTurns` is a closed range. For a fork, the range continues in the log of the
  parent at the fork point, and `hasEarlier` stays true until the first turn of the parent
  [R, one level]. A chain of forks uses the same code and did not run [I].
- One reader costs the daemon one page of the log (at most 500 records) and one chunk that waits
  for the acknowledgement of the client. The package keeps the newest 8 MB of events of an open
  thread in memory one time, for all readers of that thread [S].

**Behind the seam:** the ownership of a log, the continuation of a turn that a daemon stop cut
(`host.resumePending`), the reader of the package, the projector with its rows for turns and
inputs, the window of the last _N_ turns, the lineage of a fork, and the state of a thread.

**The deletion test.** Without this module, each caller needs the host of the package, the SQL of
the turn rows, and the rules for carried inputs and for a fork. The complexity comes back in each
caller, so the module earns its place.

**What is not in the three calls.** The bytes of an attachment need a fourth read call,
`ReadThreadMedia({ threadId, id })`. The decision record says "three calls read a thread"; that
sentence is true for the timeline and not for the bytes of an attachment. The commands are separate
calls: `StartThread`, `SendThreadMessage`, `AnswerThreadRequest`, `StopThreadTurn`, `ChangeThreadModel`,
`PutThreadMedia`.

## Module 2: the fold of a thread

**Seam:** a pure module in `packages/contracts` (`thread-fold.ts`, with its event schemas in
`thread-fold-events.ts` and its result types in `thread-timeline.ts`). It has no adapter: it is one
implementation that the window, the CLI and the Tools share.

```ts
makeThreadFold(): {
  carry(event: ThreadEvent): void      // an event before the window
  apply(event: ThreadEvent): void      // the next event of the log
  timeline(): ThreadTimeline
}
foldThreadEvents(held: { carried: ThreadEvent[]; events: ThreadEvent[] }): ThreadTimeline
withEarlierTurns(held: ThreadEvents, earlier: ThreadEarlierTurns): ThreadEvents

type ThreadTimeline = {
  messages: UIMessage[]                 // `UIMessage` of `@tanstack/ai`
  pendingInputs: ThreadPendingInput[]   // SS-44: an input that no turn took yet (a steer that waits)
  failedInputs: ThreadFailedInput[]
  steerMessageIds: string[]             // the user messages that went into a turn that ran
  requests: ThreadRequest[]             // each approval and each question, with its state
  facts: ThreadFact[]                   // each fact of Cogwork, with its cursor
  runningOperations: string[]
  cursor: ThreadCursor | null           // the `After` cursor of the next follow call
}
```

**What a caller must know:**

- Give `carry` each carried event first, and then give `apply` each event in the order of the log.
- The fold is a function of the events only. The time of a message is the time of its event, so a
  thread that opens again shows the same times [R].
- A message that no event changed keeps its object, so a view can compare by identity [R].
- After a read of earlier turns, make the fold again from the events that the client holds
  (`foldThreadEvents`). 1 MB of events takes 7 ms, so this costs nothing that a person sees [R].
- The fold reads the message ids of the adapter. An adapter that uses one id for two messages of
  one thread changes the earlier message, with no error [R]. Each adapter must give ids that no
  other message of the thread has.

**Behind the seam:** `StreamProcessor` of `@tanstack/ai` for the AG-UI chunks; the reducer of
Cogwork for the `harness.*` events and the events of Cogwork; the rule that removes the messages of
an operation that a new operation runs again; the rows for a request and for a line about the
session; the times of the messages of a Subagent.

## One more module that the build needs: the follow of a client

The prototype put the client side of the follow into the window: items in, state out, which start a
new call uses after a failure, and what a gap does. It is a pure module with no React, and its tests
do not need a daemon. The CLI and the Tools need the same rules. So the build must put it next to
the fold, in `packages/contracts`, with this interface [I]:

```ts
type ThreadView = { held: ThreadEvents; timeline: ThreadTimeline; state: ThreadState | null; live: boolean }

openThreadView(): ThreadView
applyFollowItem(view: ThreadView, item: ThreadFollowItem): ThreadView
applyEarlierTurns(view: ThreadView, earlier: ThreadEarlierTurns): ThreadView
nextFollowStart(view: ThreadView, lastTurns: number): ThreadFollowStart
```

Then a client is three lines: call `FollowThread(nextFollowStart(view))`, give each item to
`applyFollowItem`, and call again when the stream fails. The property test of SS-60 tests this
module and the daemon together, through the two seams, with no window.
