# The wake turn and the Stop in the session

Part of [Background work, the wake turn and the mark Tool on each Harness](./background-work-and-wake-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[I]** inference. The source paths are below
`packages/claude-code/node_modules/@tanstack/ai-harness/src/` (0.8.0).

## The wake turn (case 13)

### How a wake turn starts on each Harness

| Harness | Who starts the turn in the Harness                                                                                     | What the adapter does                                                                                                            |
| ------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Claude  | Claude Code, with a `system/init` frame that no input caused. The `result` has `origin.kind: "task-notification"` [R]. | It keeps the frames, and tells the module. The `chatStream` of the wake turn gives the kept frames. It sends no text to the CLI. |
| Codex   | Cogwork. Codex starts no turn when a command or a Subagent ends, also with the feature `wake_on_agent_messages` [R].   | It sends the report as the message of a `turn/start`.                                                                            |
| Cursor  | Cogwork. The SDK starts no run when a shell ends [R].                                                                  | It sends the report as the message of a new run.                                                                                 |

On Claude Code, a wake turn that Cogwork starts (the report of a thread, TO-A5) also ran: with no
turn of the CLI to take, the adapter sends the text as a message [R, `claude/out/wake-message.log`].

### Two ways to start the turn in the session

| The way                                             | What the session records                                                                                                                                                                                                                                | What is missing                                                                                                                                                                                                     |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `note(text, { wake: true })` of a session plugin    | A `harness.note` record, then a `harness.input` record with `op: "followUp"` and `wake: true`. The user message has `metadata.harness.wake: true`, and the adapter gets it [R, the three probes].                                                       | The text is in the transcript two times: an assistant note and the user message [R]. `note` returns no input id and no operation id [S, `commands.ts` 86–95]. A note of a wake that was cancelled stays [R, Codex]. |
| `session.send(text, { mode: "followUp", inputId })` | A `harness.input` record with the id that the module made. The receipt has the operation id. The events `harness.input.accepted`, `harness.input.applied` and `harness.input.settled` have that id. The text is in the transcript one time [R, the three probes]. | The message has no mark of the package. The module holds the fact "this input is a wake turn", and the adapter asks the module [R, Claude: `isWakeTurn(runId)`]. During a turn the receipt is `queued`.                                                    |

**No public event of the package says that a turn is a wake turn.** The value of
`harness.input.accepted` is `{ inputId, op, message }` [S, `types.ts` 1026–1030]. `RUN_STARTED`,
`RUN_FINISHED`, `harness.operation.started` and `harness.operation.finished` of a wake turn are the
same as those of a turn of a person [R, the three probes]. With `note`, a module must read the log
record or the transcript to find the mark.

**The recommendation: the second way.** The module makes the input id, so each event names the wake
turn, a Stop can cancel a wake that waits with `cancelInput({ inputId })`, and the timeline has the
report one time. It uses only the public `session.send`. The cost: the wake mark is a fact of
Cogwork (a record of the Cogwork plugin of SS-42), not `metadata.harness.wake`.

### The order of a wake turn

- **A wake turn goes after a turn that runs** (HI-63). A follow-up has the busy policy `queue`
  [S, `session/requests.ts` 199–204]. On Codex and Cursor, a wake that comes during a turn waits as
  a queued turn, not as a steer [R]. On Claude Code, the CLI gives the notice to the turn that runs
  and starts no turn [R, `claude/out/notice-in-turn.log`].
- **A wake turn does not release a queue that is held** (HI-26). The session has no hold: a
  follow-up that waits in the session ran immediately after a wake turn [R,
  `claude/out/wake-queue.log`]. So the queue of Cogwork (HI-24) keeps each message that waits out of
  the session, and it must know that a turn is a wake turn from the start of that turn. With a
  module of 15 lines, a held queue stayed held at the end of a wake turn, and "Resume" ran the
  message [R, `codex/out/wake.log`].
- **No wake turn starts after a Stop** (HI-63). A wake that waits is cancelled with `cancelInput`,
  and it settles `aborted`; with the id that the module made, the Stop needs no read of the log [R, Codex and Cursor]. The module starts no wake for an item that it stopped [R,
  the three probes]. Claude Code starts no turn for a task that `stopTask` stopped [R].

## Stop with a steer in delivery (case 12)

### The defect

While `deliver` of `liveTurn.onSteer` waits, the id of the steer is in `joining`. `cancelInput` and
`cancel` of the steer answer `rejected` [S, `session/inputs.ts` 560–566, `session/requests.ts`
837–843]. `session.cancel` of the turn then aborts the adapter, `deliver` rejects, and at the end
of the turn `requeueWaitingSteers` runs the steer as the next turn [S, `session/requests.ts`
1344–1379]. This ran on each Harness: `cancelInput` answered `rejected: not_waiting`, and after
`cancel` the session ran the steer as a new turn [R, `codex/out/stop-with-steer-cancel-only.log`,
`cursor/out/12-baseline.log`, and the Claude probe of the transport ticket].

### The mechanism: no change to the contract

The Stop is one function of the module that has the adapter and the session (HI-10). It does four
steps [R, the three probes]:

1. **The adapter gives up each steer that the Harness did not take.** It rejects the `deliver`
   promise, and it takes no more steers in this turn. The steer leaves `joining`.
2. **`session.cancelInput({ inputId })`** for each steer of `session.snapshot().waitingInputs`. The
   answer is `accepted`, and the steer settles `aborted`.
3. **`session.cancel({ operationId })`** for the turn. The adapter stops the turn in the Harness.
4. **The adapter stops each item of background work.**

After the four steps: the steer did not run, `session.settled({ inputId })` gave `aborted`, the
transcript does not have the steer, and the next message ran in the same process [R, the three
probes].

### Step 1 on each Harness, and the window

| Harness | Step 1                                                                                                                                                         | The window                                                                                                                                                                                                                             |
| ------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Claude  | `cancelAsyncMessage(uuid)` for each steer. `true`: the CLI removed it, and the adapter rejects `deliver`. `false`: the CLI took it first, and it is delivered. | None: the CLI answers for each steer [R, `claude/out/stop-with-steer.log`].                                                                                                                                                            |
| Codex   | Form 2: the adapter sends `turn/interrupt` and waits for `turn/completed`. Then it rejects `deliver`. It keeps the event stream open until step 3.             | None with form 2 [R]. With form 1 (reject first, interrupt at step 3) the window was 2 ms; a run that made it 14 s long showed Codex take the steer while the session had it as `aborted` [R, `codex/out/stop-with-steer-window.log`]. |
| Cursor  | The adapter rejects `deliver`. `run.cancel()` at step 3 makes the SDK answer `revert_to_followup`: the SDK did not add the steer to its conversation.          | The two records agreed in each run [R]. One case did not occur: the SDK took the steer, and its answer is not at the adapter at step 1 [I].                                                                                            |

**A steer in delivery at a Stop is a usual case, not a rare one.** On Claude Code a steer waits for
the next tool result. On Cursor a steer waited 31 s to 41 s while a Subagent ran [R].

### The record of a steer after a Stop

| The steer                                   | In the session                                                                      | In the transcript |
| ------------------------------------------- | ----------------------------------------------------------------------------------- | ----------------- |
| Not delivered (the Harness did not take it) | `aborted`, with its own operation id                                                | No                |
| Delivered, then the turn stopped            | `harness.input.joined`; `aborted`, with the operation id of the turn that it joined | Yes               |

Thus the timeline can show "not delivered" (HI-02) from the log [R, `claude/out/stop-with-steer.log`,
`claude/out/stop-after-steer.log`, `cursor/out/12-delivered.log`].

### The seam

The mechanism is seam 3 of
[the patch rules](https://github.com/audio-dog/cogwork/issues/1519#issuecomment-7563858615) (an
adapter that Cogwork owns) with seam 4 (the layer of Cogwork above the adapter). A `signal` on the
steer of `deliver` is not necessary on a Harness. The contract and the two patches do not change.
