# Prototype: the checkpoint and the rewind — the rewind in the log of Cogwork

A part of [Prototype: the checkpoint and the rewind — decisions that must change](checkpoint-and-rewind-decisions.md). Date: 2026-12-17.

Labels: **[R]** ran, **[S]** read in source, **[I]** inference. The IDs are of the resolutions of
"Grill: Git in the chat" (GC) and "Grill: storage and streaming of the conversation" (SS).

## One new decision: how Cogwork hides the later messages in its log

The resolution left this open ("Not verified", GC-52). Case 15 ran the two ways. The **fold** is
the function that makes the timeline from the events of the log (SS-52).

**Decision: a Cogwork session plugin makes the cut. Cogwork does not use `session.revert`.** The
plugin writes one public event (`cogwork/rewind:rewound`, with the target and the removed message
ids), then it calls `ctx.session.replaceTranscript` with the kept messages. The two are public
plugin calls of `@tanstack/ai-harness` [S]. It passed 19 of 19 checks [R].

This is a technical decision of the agent, for the review of the maintainer.

| Point                             | `session.revert`                                                                                                                                       | The cut of Cogwork                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| A crash between the two writes    | The record is first, and the public event is a second write that the call does not wait for. The transcript is rewound, and no client knows it [R, S]. | The event is first. The event names the target, so Cogwork can make the cut again [I]. Not run.    |
| A redo                            | It exists until the next turn (`session.unrevert`, or a revert to a later hidden message) [R]. GC-53 says "There is no redo".                          | None [R].                                                                                          |
| A rewind before the first message | Not possible: the target message always stays [R]. A rewind to the first message (GC-51) needs it.                                                     | Possible: the transcript is empty [R].                                                             |
| The payload                       | The message id only [S].                                                                                                                               | What Cogwork writes: the cause, the Session, the result of the file restore.                       |
| The idle check and the hold       | The package refuses while a turn runs, with a queued message, and with an open request [R]. It accepts a revert immediately after a send [R].          | `replaceTranscript` has no idle check [S]. Cogwork builds the check and the hold (GC-53). Not run. |

For each way:

- **The client needs one new rule in its fold** (SS-52): at the rewind event, remove the messages
  after the target. With no rule, the fold continued to show the removed messages [R]. The proof of
  the build (SS-60) needs a rewind case.
- **No record is deleted or changed,** and `keepLogRecords` stays `'all'` (SS-20): 60 rows, then 63,
  86 and 107 [R]. The cursor only increases [R]. A client from cursor 0 gets the events of the
  removed turns, then the rewind event [R].
- **A later turn does not bring the hidden messages back** [R]. After a daemon restart, the
  transcript and the fold are the rewound conversation [R].
- **The adapter gets no signal from the package** [R, S]. Cogwork does the rewind of the native
  conversation itself. With no such rewind, Claude Code answered with the removed fact [R].

## What the log holds for a turn that a rewind removed

[A comment on the ticket](https://github.com/audio-dog/cogwork/issues/1741#issuecomment-7820973731)
asks this, for a fork that reads the log of its parent up to its fork point
([the change to PH-A3](https://github.com/audio-dog/cogwork/issues/1712#issuecomment-7820477040)).

- **Each record of the removed turn stays in the log, at its position** [R]. The rewind is two
  records that the log gets after the turn. With the cut of Cogwork they are the rewind event and a
  `harness.transcript` record that cuts the transcript [R].
- A read of the log up to a position before the rewind event gives the events of the removed turn,
  and no rewind event. Thus a fork that started before the rewind shows that turn [I].
- A read up to a position after the rewind event gives the events of the removed turn, then the
  rewind event. The fold with the new rule hides the turn. Thus a fork that started after the
  rewind does not show it [I].
- The read of a fork did not run in this prototype. `host.fork`, which Cogwork no longer calls,
  copied only the visible messages [R].

## An addition: the form of the rewind copies t3code

Added on 2026-12-17, after the resolution. The decision above compared only `session.revert` and
the cut of Cogwork. The rewind of t3code was then read in source at `61ee644f`. It did not run.
A path with no folder is in `.repos/t3code/apps/server/src/orchestration-v2/`. In t3code a **run**
is what Cogwork calls a turn.

### What t3code does

| Step                       | Fact                                                                                                                                                                                                        | Source                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| The request                | The command writes one event (`checkpoint.rollback-requested`) and puts one effect (`provider-thread.rollback`) in a durable queue, in the transaction of the command. Nothing is changed at that time.     | [S] `Orchestrator.ts:16092-16352`                                          |
| The hold                   | An effect that waits blocks each later effect of the same thread, also while it waits for a new try: "so turns cannot race a pending rollback". After a crash the effect still waits, and it runs again.    | [S] `EffectOutbox.ts:355-405`                                              |
| The order                  | The native conversation first, then the files, then its own store.                                                                                                                                          | [S] `CheckpointRollbackService.ts:458-601`                                 |
| The write to its own store | One group of events in one transaction, with the lock of the thread. Each removed run gets the status `rolled_back`. The later checkpoints get `stale`, and the plans of the removed runs get `superseded`. | [S] `CheckpointRollbackService.ts:467-601`, `EventSink.ts:500-533`         |
| Nothing is deleted         | "Rolled-back turns remain in audit history but no longer exist in the provider conversation." Each reader leaves out a run with the status `rolled_back`.                                                   | [S] `CheckpointRollbackService.ts:444`, `ProjectionStore.ts:1876`, `:2728` |
| A fork                     | A fork shows a run of its parent, unless the run was rolled back before the fork was made.                                                                                                                  | [S] `ProjectionStore.ts:1886-1903`                                         |
| A turn that runs           | Only the client refuses: "Interrupt the current turn before reverting checkpoints." The server has the order of the queue.                                                                                  | [S] `apps/web/src/components/chat/useTimelineRewind.ts:133-136`            |
| A failure                  | A second command (`checkpoint.rollback.fail`) records the message for the client. There is no redo.                                                                                                         | [S] `EffectWorker.ts:582-611`                                              |

t3code is of the same kind as the cut of Cogwork: its own event, no deleted record, and readers
that hide the turns. It is not of the kind of `session.revert`.

### What the decision gets from it

| Point                | Before                                                                    | After                                                                                                                                                                                                                                       |
| -------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The crash repair     | Not run. "The event names the target, so Cogwork can make the cut again." | **Cogwork records the request for a rewind before it changes anything.** A request that did not end runs again when the daemon starts. While a request is open, no turn of that thread starts. This is also the hold that the plugin needs. |
| The order            | The conversation first, then the files (GC-52). The log had no place.     | **The native conversation, then the files, then the event in the log.** Until the event, each client shows the turns. A crash before the event leaves a log that is not changed, and the request runs again.                                |
| The unit             | The messages after a target message.                                      | **The removed turns.** The event names each removed turn, and the fold removes those turns. The checkpoints and the facts of a turn (SS-31) have the turn as their key, and the rewind of Codex has the turn as its unit [R].               |
| The number of writes | Two: the event, then `replaceTranscript`.                                 | One, if Cogwork does not need `replaceTranscript` (see below). If it does, the event is first.                                                                                                                                              |

Two conditions:

- **The native rewind must be safe to do again.** On Claude Code the rewind point is a launch
  option, and a second launch with the same point is the same rewind [I]. On Codex a second
  `thread/revert` for a turn that is gone gives "turn not found" [R]: the adapter must read that as
  "done" when the turn is not in `thread/turns/list` [I]. On Cursor the second try makes one more
  Session, and the earlier one gets the mark "ended by a rewind" [I].
- **Is `replaceTranscript` necessary?** Not checked. With an external Harness adapter the Harness
  keeps the conversation, the portable handoff reads the timeline, and Cogwork no longer calls
  `host.fork`. If no code of Cogwork reads the transcript of the package, the event is sufficient,
  and the rewind is one write [I]. A build ticket must check what the adapter gets from the package
  in the next turn: in case 15 the adapter got the kept messages and the new message [R].
