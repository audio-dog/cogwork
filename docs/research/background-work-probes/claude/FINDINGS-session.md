# Claude: the wake turn in the session, and Stop with a steer in delivery

Part of [the findings for Claude](./FINDINGS.md).

Labels: **[R]** ran (the log file is in `out/`), **[S]** read in source, **[D]** read in docs,
**[I]** inference. "[R, no session]" is a run of `raw-wire.mjs`, which has no
`@tanstack/ai-harness` session.

## The wake turn in the session

**How the adapter gives a turn of the CLI to the session.** The reader sees `system/init` with no
input of the session. It keeps the frames, and it calls the host. The host starts a turn in the
session. The `chatStream` of that turn takes the kept frames, then the live frames, to the `result`.
It sends no text to the CLI [R].

**Two ways to start the turn in the session.** The two ran [R].

| The way                                                                           | What the session records                                                                                                                                                                                                                                | What is missing                                                                                                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `note(text, { wake: true })` of a session plugin (`bash.log`, `wake-message.log`) | A follow-up input with `wake: true`. The user message has `metadata.harness.wake: true`, and the adapter gets that metadata.                                                                                                                            | The text is in the transcript two times: an assistant note and the user message. `note` returns nothing, so the host has no input id and no operation id. No public event has the mark (see below). |
| `session.send(text, { mode: "followUp", inputId })` (`bash-wake-via-send.log`)    | A follow-up input with the id that the host made (`wake-1`). The receipt has the operation id. Each event of the input has that id: `harness.input.accepted`, `harness.input.applied`, `harness.input.settled`. The text is in the transcript one time. | The message has no mark of the package. The module holds the fact "this input is a wake turn", and the adapter asks the module (`isWakeTurn(runId)`).                                               |

**No public event of `@tanstack/ai-harness` says that a turn is a wake turn.** The value of
`harness.input.accepted` is `{ inputId, op, message }` (`src/types.ts` 1026–1030) [S]. The events
of the wake turn of `note` are the same as those of a follow-up of a person [R, `wake-message.log`
with `ALL_EVENTS=1`]. The mark is only in the stored input record and in the message of the
transcript.

**A wake turn and a queue that is held.** The session has no hold: a follow-up that waits in the
session ran immediately after a wake turn [R, `wake-queue.log`]. Thus the queue of Cogwork (HI-24)
must keep a message that waits out of the session, and it must know which turn is a wake turn. The
second way above gives the queue that fact: the module made the input id.

**A wake turn goes after a turn that runs** (HI-63): a follow-up of the session has the busy
policy `queue` (`src/session/requests.ts` 199–204) [S]. When a command ended during a turn, the CLI
gave the notice to that turn, and it started no turn by itself: the agent said in that turn that
the command ended [R, `notice-in-turn.log`].

**The moment between the end of an item and its wake turn.** `task_notification` comes before the
`system/init` of the turn that the CLI starts, and the turn of the session starts after that. With
no more facts, the thread is _idle_ in that moment, and a Run could end there. The driver records
the fact `wake.queued` at the notification, before the end of the item, and `wake.ended` when a
turn starts. Then no moment is _idle_ [R, `mark.log`: the facts `wake.queued`, `background.ended`,
`turn.started`, `wake.ended`]. The CLI starts no turn for a task that was stopped, for a task of a
Subagent, and for a task that a new process found with no end [R, `list-stop.log`,
`subagent.log`, `process-ends-kill.log`].

## Stop with a steer in delivery

The mechanism needs no change to the live-turn contract. The Stop is one function of the layer that
has the adapter and the session. It does four steps in this sequence [R, `stop-with-steer.log`]:

1. **The adapter gives up each steer that the CLI did not take.** For each one, it calls
   `cancelAsyncMessage(uuid)` of the SDK. The answer `true` means that the CLI removed the steer:
   the adapter rejects the `deliver` promise. The answer `false` means that the CLI took the steer
   first: the adapter leaves it, and it is delivered.
2. **The session cancels each input that waits:** `session.cancelInput({ inputId })`. Before step 1
   this call answers `rejected: not_waiting` [R]. After step 1 it answers `accepted`, and the steer
   settles as `aborted` [R].
3. **The session stops the turn:** `session.cancel({ operationId })`. The adapter sends
   `interrupt({ cancelQueued: true })`.
4. **The adapter stops each item of background work:** `stopTask`.

The result: the turn ended as cancelled, the steer settled as `aborted` with its own operation id,
the transcript has no message of the steer, no model call ran for it, and the next message ran in
the same process [R].

**The window.** Step 1 asks the CLI, so there is no window: the CLI answers for each steer if it
removed it. When the CLI took the steer before the Stop (`stop-after-steer.log`), the adapter had
nothing to give up. The steer is in the transcript, and it settled as `aborted` with the operation
id of the turn that it joined [R]. Thus the two cases are different in the log: "not delivered" has
no message and its own operation id; "delivered, then stopped" has the message and the id of the
turn.

**The seam.** This is seam 3 of the patch rules (an adapter that Cogwork owns), with seam 4 (the
layer above). A `signal` on the steer of `deliver` is not necessary for the Stop.
