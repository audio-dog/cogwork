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
