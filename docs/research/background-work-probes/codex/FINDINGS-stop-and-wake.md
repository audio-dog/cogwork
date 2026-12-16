# Codex: Stop with a steer in delivery, and the wake turn

A part of [the Codex findings](./FINDINGS.md). Labels: **[R]** ran (the log file is in `out/`),
**[S]** read in source (file and line), **[D]** read in docs, **[I]** inference.

## Stop with a steer in delivery

The Stop is a function of the layer that owns the adapter and the session. It needs no change to the
contract, and no change to a patch. Two forms ran.

**Form 1: give up, `cancelInput`, `cancel`** [R, `stop-with-steer.log`]

1. (a) `adapter.giveUpSteers(threadId)`: the adapter rejects each `deliver` promise that waits, and
   takes no more steers in this turn. The steer leaves `joining`
   (`session/turn-parts.ts` 1039–1041 [S]).
2. (b) `session.cancelInput({ inputId })` for each steer of `session.snapshot().waitingInputs`. Before
   step (a) the answer is `rejected: not_waiting` [R]. After step (a) the answer is `accepted` at the
   first try, and `session.settled({ inputId })` gives `aborted` [R].
3. (c) `session.cancel({ operationId: turn.id })`: the adapter sends `turn/interrupt`, and Codex
   removes the steer [R].
4. (d) `adapter.stopBackground(threadId)`: see case 15.

The result: the steer does not run, the Codex thread does not have it, and the next turn of the
person does not act on it [R].

**The window of form 1.** Codex accepted the steer before the Stop (the response of `turn/steer`).
It takes the steer when the command of the turn ends. Between step (a) and `turn/interrupt` on the
wire there is 1 ms [R, `stop-with-steer.log`; 2 ms and 3 ms in the two runs before it]. In that
time Codex can take the steer. `stop-with-steer-window.log` makes the window 14 s long [R]:

- Codex sends the `userMessage` item with the client id of the steer, and the agent replies `BRAVO`.
- The session has the steer as `aborted` ("not delivered"). The turn ends as a completed turn, and
  `session.cancel` answers `rejected: not_running`.
- The adapter sees the item (the state `recorded-after-give-up`), so Cogwork can know. The session
  record stays wrong.

**Form 2: `turn/interrupt` first** [R, `stop-with-steer-interrupt-first.log`]. This form has no
window.

1. (a) `adapter.interruptForStop(threadId)`: the adapter sends `turn/interrupt` and waits for
   `turn/completed`. Then it rejects each `deliver` promise that waits. It keeps the event stream of
   the turn open, so the session does not end the turn and run the steer.
2. (b) and (c) and (d) as in form 1. At step (c) the adapter closes the stream.

A steer that Codex took before the interrupt has its `userMessage` item before `turn/completed`. Then
`deliver` resolved, and the session has the steer as joined, which is correct [I]. The form needs a
time limit in a build: the stream stays open until the session cancels the turn [I].

A `signal` on the steer of `deliver` is not necessary for Codex.

## What the session records for a wake turn

Two ways start a turn that no person started. The two ways ran each part of case 13 and case 7
[R, `wake.log`, `background-wake.log` for `note`; `wake-via-send.log`,
`background-wake-via-send.log` for `send`]. `WAKE_VIA=send` selects the second way.

- **`note`:** `ctx.session.note(text, { wake: true })` of a session plugin (`definePlugin`, in
  `plugins` of `defineHarness`).
- **`send`:** `session.send(text, { mode: "followUp", inputId: "wake-<n>" })`, the public API, with
  an input id that Cogwork makes.

| What                                  | `note(text, { wake: true })`                                         | `session.send` with `mode: "followUp"` and `inputId`                    |
| ------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| What the call returns                 | Nothing. No input id, no operation id.                               | The receipt: `{ inputId: "wake-1", status: "accepted", operationId }`.  |
| The input record of the log           | `harness.input` with `op: "followUp"` and `wake: true`               | `harness.input` with `op: "followUp"`, and no `wake`                    |
| The input id                          | The session makes it (`in-…`).                                       | The id that Cogwork made (`wake-1`).                                    |
| The events `harness.input.*`          | `accepted`, `applied`, `settled`. No one has a wake mark.            | The same three. Each one has the id `wake-1`.                           |
| The transcript                        | An assistant note and a user message: the text is there two times.   | A user message: the text is there one time.                             |
| The user message                      | `metadata.harness.wake: true`                                        | No wake mark.                                                           |
| What the adapter gets                 | The wake mark, on the last user message of `chat()`.                 | No wake mark.                                                           |
| How the layer above knows a wake turn | It reads the log: the input of the operation has `wake: true`.       | `harness.input.applied` has `wake-1` and the operation id. No log read. |
| A wake during a turn                  | It waits as a queued turn (`delivery: "queue"`).                     | The same. The receipt has `status: "queued"`.                           |
| The entry of `waitingInputs`          | No wake mark. The id is `in-…`.                                      | No wake mark. The id is `wake-3`, so the layer above knows it.          |
| A wake that waits at a Stop           | The Stop reads the log to find it, then `cancelInput`: `aborted`.    | `cancelInput({ inputId: "wake-4" })`: `aborted`. No log read.           |
| A note that stays after the cancel    | Yes: the session writes the note before the next turn.               | No note.                                                                |
| A held queue above the session        | The end of the wake turn releases nothing.                           | The same.                                                               |
| The patches                           | None: it passed on the packages with no patch (`no-patch-wake.log`). | None: it passed with no patch (`no-patch-wake-via-send.log`).           |

- **The events of a turn.** `RUN_STARTED` and `RUN_FINISHED` of a wake turn have the same fields as
  those of a turn of the person. No event has a wake mark, in the two ways [R].
- **The event `harness.input.accepted` has no `wake` field** (`session/inputs.ts` 1245–1253 [S];
  `wake.log` [R]). So with `note`, only the log and the transcript have the mark. The driver reads
  the input record of the log to make the fact `turn.started { wake: true }`.
- **With `send`, the mark is the id.** The driver keeps the ids that it made. The event
  `harness.input.applied` gives the operation id of each one. A read of the log is not necessary
  [R, `wake-via-send.log`: `wakeByEvents: true`].
- **A wake during a turn.** It is not a steer (`session/requests.ts` 273–279 [S]). It runs after the
  turn [R, the two ways].
- **A queue that is held.** The queue of Cogwork is above the session. The module needs the wake mark
  of each turn that starts or ends: the end of a wake turn releases nothing. The case has that module
  in 15 lines: with a held queue, the wake turn ends and the message stays; after "Resume" the
  message runs [R, the two ways].
- **Codex gets the text one time** in the two ways: the adapter sends only the user messages [R].

What is missing in each way:

- **`note`:** it returns no input id, and an entry of `waitingInputs` has no wake mark
  (`session/inputs.ts` 390–411 [S]). The note of a wake that was cancelled stays: the session writes
  it to the transcript before the next turn (`session/base.ts` 1429–1446 [S]; the log has
  `harness.note`, and the transcript at the end of the case does not have it yet [R]).
- **`send`:** the record has no mark that says "no person started this turn". The mark is only the
  id that Cogwork made, so Cogwork must keep it, also after a restart [I]. A view that reads the
  transcript sees a message of the person [I]. The session does not refuse `wake-<n>` from a client:
  a client can send an input with an id of that form [I].
