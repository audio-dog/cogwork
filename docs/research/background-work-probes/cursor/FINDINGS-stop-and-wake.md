# Cursor: Stop with a steer in delivery, and the wake turn in the session

PROTOTYPE, not for a pull request. A part of [the Cursor findings](./FINDINGS.md). The labels are the
labels of that file. The paths of `@tanstack/ai-harness` are below
`packages/claude-code/node_modules/@tanstack/ai-harness/src/`.

## Stop with a steer in delivery

**Result: the three steps work with no change to the contract.** [R] `12.log`, `12-real.log`,
`12-taken.log`, `12-taken-late.log`.

Stop is a function of the layer that owns the adapter object and the session (`stop()` in
`cursor-probe-thread.mjs`):

1. **(a)** `adapter.abandonSteers()` (`cursor-steer-delivery.mjs`): the adapter rejects the
   `deliver` promise of each steer that the Harness did not take. Until the next turn, it rejects
   each later `deliver` immediately. The session then takes the steer out of `joining` [S]
   `session/turn-parts.ts` 1039–1041, and it writes the warning event
   `harness.plugin.warning { plugin: "harness:live-turn" }` [R] `12.log`.
2. **(b)** `session.cancelInput({ inputId })` for each steer in `session.snapshot().waitingInputs`
   (`delivery: "steer"`). The answer was `accepted`, and the steer settled `aborted`. The same step
   cancels each wake that waits (see below).
3. **(c)** `session.cancel({ operationId: turn.id })`. The adapter calls `run.cancel()`. The turn
   ended 29 ms to 52 ms after the Stop started.

The three steps took 2 ms in the driver [R] `12.log` (`stop.ms`). After them:
`session.settled({ inputId })` gave `aborted`, no turn started in 6 s, and the transcript of the
session did not have the steer.

The problem without step (a) and step (b) also ran on Cursor [R] `12-baseline.log`: during delivery
`cancelInput` answered `rejected: not_waiting`, and after `cancel` the session ran the steer as a
new turn (`settled` gave `completed`).

### The window

`run.steer()` answers `complete_delivered` only when the turn of the SDK takes the message. The
time is not constant:

| Situation                           | Time to `complete_delivered`          | Log                          |
| ----------------------------------- | ------------------------------------- | ---------------------------- |
| A steer during a foreground command | 263 ms, 1458 ms                       | `14.log`, `12-delivered.log` |
| The same, in the runs before        | 185 ms to 4.7 s (5 runs)              | The logs were replaced       |
| A steer while a Subagent runs       | 30.4 s (until the Subagent completed) | `11b.log`                    |
| The same, in the runs before        | 31.0 s, 38.4 s, 40.7 s                | The logs were replaced       |
| The probes of the transport ticket  | 0.16 s and 0.24 s                     | [R there]                    |

So a Stop with a steer in delivery is a usual situation on Cursor: a steer waits while a Subagent
runs. Case `12` holds the steer with a delay of the probe (12 s, before the adapter gives the steer
to the SDK). Case `12-real` has no delay of the probe: a Subagent runs, and the Stop comes 1.5 s
after `run.steer()` started.

### The record when the SDK has the steer

- **`run.steer()` is in progress at the Stop** (`12-taken.log`, `12-taken-late.log`,
  `12-real.log`). The session records the steer as `aborted`. `run.cancel()` then makes the SDK
  answer `revert_to_followup` for the steer (17 ms, 144 ms and 1515 ms after the send). The SDK did
  not add the steer to its conversation (no `user-message-appended`). So the two records agree [R].
- **The SDK answered `complete_delivered` before the Stop** (`12-delivered.log`). The session wrote
  `harness.input.joined`, and the transcript has the steer. No steer waited at the Stop. After
  `cancel`, the first input and the steer settled `aborted` with the turn, and no turn started [R].
- **The SDK took the steer, and its answer is not at the adapter when step (a) runs.** This did not
  occur in a run. Then the session records `aborted`, and the conversation of the SDK has the
  message [I]. The adapter can see it: the answer `complete_delivered` comes after the adapter gave
  up the steer (the probe logs `afterAbandon: true`).
- **The Stop also ended the Subagent and its command** [R] `12-real.log`.

No seam of the patch rules was necessary. A `signal` on the steer of `deliver` is not necessary for
Cursor.

## The wake turn in the session: two ways

The layer of Cogwork above the session starts a wake turn in one of two ways (`wake()` in
`cursor-probe-thread.mjs`, the environment variable `WAKE_VIA`):

- **`note`**: `ctx.session.note(text, { wake: true })` of a session plugin
  (`definePlugin({ name: "cogwork/wake", setup(ctx) { … } })`). In `defineHarness`, `plugins` is a
  function: `plugins: () => [wakePlugin]` [S] `define.ts` 417.
- **`send`**: `session.send(text, { mode: "followUp", inputId: "wake-<n>" })`. Cogwork makes the
  input id.

The two ways ran in the same three situations [R] `13.log` (note), `13-via-send.log` (send): a wake
with no turn, a wake during a turn of a person, and a wake that waits when a Stop comes. Case 11 ran
the two ways after a real shell ended [R] `11.log`, `11-via-send.log`. The two ways also passed
with no patch [R] `no-patch-13.log`, `no-patch-13-via-send.log`.

| What the session has        | `note`                            | `send`                                           |
| --------------------------- | --------------------------------- | ------------------------------------------------ |
| The API                     | A session plugin                  | The public `session.send`                        |
| The input id                | The session makes it              | Cogwork makes it (`wake-1`)                      |
| What the call returns       | Nothing                           | A receipt with the operation id                  |
| The input record of the log | `op: "followUp"`, `wake: true`    | `op: "followUp"`, no `wake`                      |
| A `harness.note` record     | One for each wake                 | None                                             |
| The text in the transcript  | Two times                         | One time                                         |
| The user message            | `metadata.harness.wake: true`     | No metadata                                      |
| The events (`onEvent`)      | No wake mark                      | No wake mark, but each one has the id of Cogwork |
| A wake during a turn        | It waits, `delivery: "queue"`     | The same, and the receipt is `queued`            |
| A wake that waits at a Stop | `cancelInput` accepted, `aborted` | The same                                         |

The details:

- **The receipt of `send`** is `{ inputId: "wake-1", status: "accepted", operationId }` with no
  turn, and `{ inputId: "wake-2", status: "queued", operationId }` during a turn [R]
  `13-via-send.log`. So Cogwork has the id of the wake turn before the turn starts.
- **The events of `send`**: `harness.input.accepted`, `harness.input.queued`,
  `harness.input.applied` and `harness.input.settled` have `inputId: "wake-<n>"` [R]
  `13-via-send.log`. So Cogwork knows which turn is a wake turn, and which waiting input is a wake,
  with no read of the log. `snapshot().waitingInputs` has the same id.
- **The transcript of `note`** has the text two times: an assistant message (the note, id `msg-…`,
  no metadata), then a user message (id `user-<inputId>`) with the wake mark. **The transcript of
  `send`** has it one time: the user message `user-wake-1` [R]. In the two ways the probe adapter
  sends only the last user message to the SDK, so the agent got the text one time.
- **The events of the two ways** are the same as the events of a turn of a person, apart from
  `op: "followUp"` in `harness.input.accepted` [R] `13.log`, [S] `types.ts` 1026–1030.
- **The id with `note`.** `note()` returns no input id. The driver finds the id in the
  `harness.input.accepted` event that has the text that it wrote. A different source is the
  `harness.input` record of the log (`wake: true`), or the user message `user-<inputId>`.

What is missing in each way:

- **`note`**: an input id for Cogwork, and a wake mark in the events.
- **`send`**: a mark of the session that no person started the turn. The input record, the user
  message and the events are those of a follow-up of a person. Only the record of Cogwork (the id
  that it made) says that the turn is a wake turn. A layer that reads only the session log or the
  transcript cannot see it [I].

### A wake that waits at a Stop

A wake came during a turn of a person, so it waited in the queue of the session. Then the Stop ran.
Step (b) of Stop called `session.cancelInput({ inputId })` with the id of the wake. The answer was
`accepted`, the wake settled `aborted`, and no turn started in 6 s [R] `13.log`,
`13-via-send.log`. With `send`, the id is the id that Cogwork made. With `note`, the driver has the
id from the `harness.input.accepted` event.

### What the queue of Cogwork needs (case 13)

The end of a wake turn and the end of a turn of a person give the same events and the same
`turn.ended` fact. The queue module must keep "this turn is a wake turn" from the start of the turn
(the fact `turn.started { wake: true }`), and it must not release a held queue at the `turn.ended`
of that turn [I]. With `send`, the module has this from the input id that it made.

More facts [R] `13.log`:

- While a wake waits, `snapshot().activeOperations` has two entries: the turn that runs, and the
  wake turn that waits. The number of `activeOperations` is not the number of turns that run.
- Between the fact `background.ended` and the fact `turn.started` of the wake turn, the activity is
  `idle` for a moment [R] `11.log`. A module that shows the activity must record that a report
  waits, or it must start the wake first [I].
- When `note()` resolved with no turn, `snapshot().status` was `running`, and the wake turn was in
  `activeOperations`.
