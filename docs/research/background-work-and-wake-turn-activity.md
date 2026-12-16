# The function that computes the activity

Part of [Background work, the wake turn and the mark Tool on each Harness](./background-work-and-wake-turn.md).

Labels: **[R]** ran, **[S]** read in source, **[I]** inference.

## The function

`background-work-probes/shared/background-work.mjs` has one pure function, `threadState(facts)`. It
folds a list of recorded facts, oldest first, into the state of one thread. It reads nothing else:
no Harness event, no status of a `@tanstack/ai-harness` session, no clock (HI-11). The test file
`background-work.test.mjs` has 20 cases, and each one passes [R]:

```sh
cd docs/research/background-work-probes
../../../node_modules/.bin/node --test shared/
```

The three probes use this one function. Each driver records the facts of its Harness and asserts
the activity at each step [R].

## The facts

| Fact                  | Fields                | Who records it                                                         |
| --------------------- | --------------------- | ---------------------------------------------------------------------- |
| `turn.started`        | `turnId`, `wake`      | The module, from `harness.operation.started` of the session            |
| `turn.ended`          | `turnId`, `outcome`   | The module, from `harness.operation.finished`                          |
| `request.opened`      | `requestId`, `kind`   | The module, from `harness.wait.opened`, or from a request with no turn |
| `request.closed`      | `requestId`           | The module, from `harness.wait.settled`, or at the answer              |
| `background.started`  | `id`, `kind`, `label` | The adapter, from the connection to the Harness process                |
| `background.marked`   | `id`, `mark`          | The mark Tool                                                          |
| `background.reported` | `id`                  | The adapter: an item reports and continues (a Monitor of Claude Code)  |
| `background.ended`    | `id`, `outcome`       | The adapter, from the connection                                       |
| `wake.queued`         | `wakeId`              | The module: a report waits for the agent, and a wake turn will start   |
| `wake.ended`          | `wakeId`              | The module: the wake turn started, or a Stop cancelled the wake        |
| `process.ended`       | `reason`              | The owner of the process, as one event (PO-40)                         |

The kinds of an item are `subagent`, `command`, `monitor` and `thread`. The marks are `wait`,
`needs-person` and `none`.

## The rules

1. **Waiting for a person** is first: an open request, or an item with the mark `needs-person`.
   This is true also while a turn runs.
2. **Working:** a turn runs; or a report waits for its wake turn; or an item holds the thread.
3. **Idle:** the other cases.
4. **What holds the thread (HI-61).** A Subagent and a `thread` item always. A command or a Monitor
   only with the mark `wait`.
5. **The end of the process (PO-40, PO-41).** `process.ended` ends the turn, each request, and each
   item that is work of the process (`subagent`, `command`, `monitor`). The state names each of
   those items in `lost`, with `held`: it held the thread at that time. `lostHeldWork(facts)` is
   true when one of them held the thread: a chat thread then continues with no action of a person
   (HI-06).
6. **A `thread` item** is a thread that this thread waits for: a child thread, or a thread that the
   agent marked (TO-60, TO-A5). It is not work of the Harness process, so `process.ended` does not
   end it (PO-31).
7. **The next turn clears the list of lost work:** the note about the loss went with that turn.

## Three things that the probes found

### A report that waits must hold the thread

Between the end of an item that held the thread and the start of its wake turn, the thread was
_idle_ for a moment [R: `cursor/out/11.log`, and the Claude runs before the change]. A Run does
not end while the activity is _working_ (HI-04), so a Run could end in that moment. The facts
`wake.queued` and `wake.ended` close it. The module records `wake.queued` before the
`background.ended` of the item. With them, no moment is _idle_ [R, `claude/out/mark.log`].

### "Lost" is not always true for a command

On each Harness, a command of the agent continues as an OS process when the Harness process ends by
`SIGKILL` or by a crash [R, the three probes]. The function puts that command in `lost`. That is
the record of Cogwork: Cogwork has no connection to it. It is not a fact about the OS process. See
[the end of the process](./background-work-and-wake-turn-process.md) for what the owner of the
process must do.

### The status of the session is not the activity

After a turn with a Subagent in the background, the status of the `@tanstack/ai-harness` session
was `idle`, and the activity was _working_ [R, `claude/out/subagent.log`]. This is the reason for
HI-11.

## What the function does not do

- It does not decide which end of an item starts a wake turn. On Claude Code the CLI decides. On
  Codex and Cursor the module decides (HI-63).
- It has no `outcome` rule. An item that ended is not in the state. The timeline of the thread
  shows the outcome.
- It is JavaScript with no schema. The build writes it in the engine with Effect Schema for the
  facts (`docs/agent-patterns/effect-schema-unions.md`).
