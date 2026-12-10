# Prototype: the `@tanstack/ai-harness` log store on the Control store, with Effect

Date: 2026-12-10. Ticket: [#1522](https://github.com/audio-dog/cogwork/issues/1522). Branch:
`prototype/1522-harness-log-store`. This branch does not merge.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. Versions:
`@tanstack/ai-harness` 0.8.0 (patched), `@tanstack/ai-persistence` 1.2.0, `effect` 4.2.1,
`drizzle-orm` 1.0.0-rc.6. "thread" is the word of the map for a chat. "session" is the object of
`@tanstack/ai-harness`. A **Session** is the Cogwork glossary term.

**Answer.** The cost is small. The `LogStore` and the `SessionIndexStore` run on the Control store
through the engine's `SqlClient`, and they pass the 75 upstream conformance cases. The Promise-based
host runs as an Effect service. The store costs about 1 % of a streamed turn. The open work is not in
the database. It is in the 13 places below where the two models do not fit, and the largest one is
the Run ledger.

Two things that the plan named are not done. The prototype did not build the `runs` projection
(section 5). It did not run the `Reactivity` service of `SqlClient`; it read the source (section 6,
item 5).

## 1. What the prototype has

| File (`packages/engine/src/`) | Lines | Content                                                                                                                                |
| ----------------------------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `control-store-schema.ts`     | +66   | Six tables: `thread_log_owners`, `thread_log_records`, `thread_log_offers`, `thread_log_snapshots`, `thread_log_hosts`, `thread_index` |
| `thread-log-store.ts`         | 285   | The 15 `LogStore` methods, and the listener registry for `subscribe`                                                                   |
| `thread-log-ownership.ts`     | 193   | Acquire, renew, release, host heartbeat, and the list of logs without an owner                                                         |
| `thread-index-store.ts`       | 172   | The six `SessionIndexStore` methods; each filter of `list` is SQL                                                                      |
| `thread-store-contract.ts`    | 6     | The error classes that the contract requires for a refused argument                                                                    |
| `thread-host.ts`              | 99    | `createHarnessHost` as the `ThreadHost` service with `runTurn`                                                                         |
| Tests and fixtures            | 233   | The conformance suite, and five host tests                                                                                             |

The tables follow the SQL recipe in `docs/persistence/store-reference.md` of `TanStack/ai` [D]. Each
method that writes more than one row runs in `sql.withTransaction`, and a failure rejects [S].

## 2. Size of the work

- **Code:** about 1,050 lines with tests, written and reviewed in one agent session.
- **Conformance:** 75 cases pass: log 11, ownership 18, input lane 11, snapshots and lifecycle 12,
  across instances 4, sessions 19 [R]. The other 30 cases are for stores that Cogwork does not
  provide (`messages`, `runs`, `interrupts`, `metadata`, media), and the suite skips them by option.
- **Host tests:** 5 pass, on a real Control store file and a scripted adapter [R].

The lint rules cost more time than the SQL. They forbid a global error class in a failure channel,
`return null`, `JSON.stringify` in Effect code, and `Effect.fnUntraced`. The contract of the package
requires `RangeError`, `TypeError` and `null`. Section 6, item 2 has the result.

## 3. The host as an Effect service

`thread-host.ts` shows the three things the ticket asks for [R]:

| Need                       | How                                                                                                                                                                                   | Test                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Acquire and release        | The host: `Effect.acquireRelease`, and the release calls `host.close({ recoverable: true })`. The session handle: `Effect.acquireUseRelease`, and the release calls `session.close()` | Each test builds and closes a host. No test shows the release of the handle                           |
| Interruption to `cancel`   | `Effect.onInterrupt` calls `operation.cancel("interrupted")`                                                                                                                          | The adapter gets the abort signal while the host stays open. The test fails without the `cancel` call |
| Rejections to typed errors | `Effect.tryPromise` maps a rejection to `ThreadHostError` with `reason` `open` or `turn`                                                                                              | A model failure gives `reason: "turn"`                                                                |

More results from the same tests:

- **A new host continues a thread.** The second host on the same store file sends the model the
  first question, the first answer, and the second question.
- **An input runs once.** The same `inputId` on a new host returns the stored answer, and the model
  gets one call.
- **Each call has a bound.** `host.open` has 30 seconds. The caller gives the deadline of the turn.
  A turn that passes its deadline is cancelled and fails with `reason: "turn"`. Each release and each
  cancel has 10 seconds, and a failure there is a warning in the log.

The stores are Promise objects, because the package calls them from Promise code. Each store takes
one runner from `FiberSet.makeRuntimePromise` when its layer starts, as `session-store.ts` does [S].

## 4. Measurements

One streamed turn: 2,000 text deltas, 1 ms apart, through the host and the SQL store, on a temporary
Control store file, on this machine (macOS, APFS, Node 26.13) [R]. A decorated store measured each
`append` call. The script is not on the branch.

| `synchronous`      | Appends | Records | Append p50      | Append p95      | Append max | Store share of the turn |
| ------------------ | ------- | ------- | --------------- | --------------- | ---------- | ----------------------- |
| FULL (the default) | 42      | 43      | 0.46 to 0.74 ms | 0.66 to 1.44 ms | 1.58 ms    | 0.8 to 1.4 %            |
| NORMAL             | 42      | 43      | 0.56 ms         | 0.98 ms         | 1.07 ms    | 0.9 %                   |

- The host merges streamed text for 100 ms, so 2,000 deltas become 34 `harness.event` records.
- The difference between FULL and NORMAL is smaller than the difference between two runs. Thus the
  prototype does not set `synchronous`, and it does not need a worker thread for SQLite.
- The numbers are from the code before the review changes. The review added one sub-select to the
  owner read of each `append`.
- Not measured: more than one thread at the same time, and a slow disk.

## 5. What the session log makes of the Run ledger

One turn writes these records [R]:

| Record type                             | Count | Bytes  | Content                                               |
| --------------------------------------- | ----- | ------ | ----------------------------------------------------- |
| `harness.event`                         | 34    | 24,585 | The stream, in parts of 100 ms                        |
| `harness.transcript`                    | 2     | 17,282 | The messages of the model context                     |
| `harness.input`, `.applied`, `.settled` | 3     | 341    | The input with its `inputId`, and how it ended        |
| `harness.run.node`                      | 1     | 90     | `runId`, `kind: "turn"`, `inputId`                    |
| `harness.run`                           | 1     | 126    | `runId`, `threadId`, `startedAt`, `status: "running"` |
| `harness.run.update`                    | 1     | 213    | `status: "completed"`, `finishedAt`, token usage      |
| `harness.usage`                         | 1     | 193    | The model, the `runId`, and the token usage           |

The thread index entry has the harness name, the two times, and the token totals. It has no title.

**A Run is a fold of four record types.** The id, the start, the status, the end, the model and the
tokens of a `runs` row come from `harness.run.node`, `harness.run`, `harness.run.update` and
`harness.usage`. Thus the Run ledger cannot stay a second authority: the log is the authority for
these fields, as "Name the authority; derive the rest" says.

**The package does not know the other fields.** The Workspace, the Work item, the Workflow, the
Operation, the Harness, the branch and the Run plan are Cogwork facts. Two places can hold them: a
Cogwork record in the same log (`session.append`, [D] `docs/harness/session-log.md`), or the
`metadata` field of the thread index entry.

**The package guarantees only some fields.** Its guide names the fields of `harness.run.node` that
a reader can use: `runId`, `kind`, `user`, `agent`, `parentRunId`, `key`, `limits` and `budget`. It
says that the other fields "can change" [D]. The status and the tokens are in the records with no
such guarantee.

**The stream is stored twice.** The reply text is in `harness.event` and in `harness.transcript`.
The Run ledger today stores each event once.

**The `runs` projection is not built.** The plan was to test one open point: the store writes the
`runs` row in the `append` transaction, or a reader follows the log after the commit. The prototype
did not test it. The first option gives one transaction, and it makes the store read records, which
the contract says a store does not do. The second option keeps the store opaque and needs a cursor.
The field guarantee above makes this a design decision more than a measurement.

## 6. Each place where the two models do not fit

1. **Run ledger.** Two authorities for a Run (section 5). This is the largest mismatch.
2. **Error classes.** The contract rejects with `RangeError`, `TypeError`, `Error`, and the package's
   own classes. The lint forbids a global error in a failure channel. A refused argument is thus a
   defect: the stores call `Effect.die` with the contract class, and the Promise rejects with it [R].
3. **Listener failure.** The conformance suite requires `console.error` when a listener throws. The
   store uses `Console.error`, not `Effect.logError`, so the daemon log does not get this failure
   through the Effect logger [R].
4. **Clock.** The contract says the store clock decides each expiry. The stores use the Effect
   `Clock`. With one daemon on one machine the two are the same clock [I].
5. **`subscribe` across instances.** One registry in the process serves each store instance, and
   `sql.afterCommit` calls the listeners after the commit [R]. A second process gets no signal. The
   daemon lock permits one process, so this is sufficient. The `twin` of the conformance suite is a
   second instance in the same runtime. The `Reactivity` service of `SqlClient` can hold such a
   registry: it has `registerUnsafe`, and its `invalidate` waits for the commit [S]. It does not
   isolate a listener that throws, and it is marked unstable [S]. The prototype did not run it.
6. **Ownership for many hosts.** Epochs, pins, the host heartbeat and the orphan list are for many
   machines. Cogwork has one daemon. They cost about 200 lines and 22 conformance cases. Cogwork uses
   them for one thing: a thread whose host stopped is taken again after its time limit.
7. **Retention.** `retainRunEvents` deletes Run events after 30 days or above 256 MB. It does not
   touch the log tables. Only a snapshot with `keepLogRecords: "since-snapshot"`, or `deleteLog`,
   removes records. Thus the log has no size limit today.
8. **Schema convergence.** A rename-shaped diff moves the whole Control store to a backup. A table
   that gains a required column is recreated. Each of these now deletes threads. This must change
   before a release.
9. **Write gate.** The stores use `sql.withTransaction` and not `ControlStore.withWrite`, as the Run
   ledger does. The gate serializes the coordination writes; the log does not need it [I].
10. **Turn deadline.** Two bounds apply to one turn: the deadline that the caller gives `runTurn`,
    and `durability.timeoutMs` on the harness definition of the package.
11. **Interruption is a user cancel.** An Effect interruption does not say why it came. `runTurn`
    answers each one with `operation.cancel`, and the turn ends `aborted`. A daemon stop interrupts
    the same fibers, so the turn is cancelled before `host.close({ recoverable: true })` can keep it
    for the next start [I].
12. **Test clock.** The host uses real timers, so the host tests use `it.live`. `TestClock` cannot
    move the 100 ms buffer or the ownership renewal.
13. **Words.** The `harness` column holds the name of a `defineHarness` definition, not a Cogwork
    Harness. The tables say "thread" and the glossary says Session. The conversation model decides
    the words.

Two smaller limits: the title search of the thread list lowers the stored title with SQLite
`lower()`, which changes ASCII letters only [S]. The spans of the store methods do not nest below
the span of the turn, because the host calls the store from Promise code [I].

## 7. Not done, and not verified

- **A real CLI.** The host tests use a scripted adapter. No Harness adapter with the live turn ran
  through this host.
- **Recovery at boot.** Nothing calls `host.resumePending`. A turn that a crash stopped stays in the
  log until a host opens its thread.
- **Snapshot and truncate from the host.** The conformance suite tests the store methods. No test
  runs a host long enough to write a snapshot (1 MB or 5 minutes).
- **The `metadata` store** and the media stores. The host works without them [S].
- **The `runs` projection** (section 5), and a run of the `Reactivity` service (section 6, item 5).
- **More than one thread at a time**, and a second process.
- **A caller.** No daemon code calls `runTurn`. When one does, the host needs an access rule, and
  `ThreadHostError` must not carry a raw exception message to a client (ADR 0005).
- **A Scenario.** The prototype has no user interface, so no Scenario covers it.

## 8. What this means for the next tickets

- **The conversation model** decides the authority for a Run, and where the Cogwork facts of a Run
  live (a Cogwork record in the log, or the thread index metadata). It also decides what an
  interruption means: a cancel by the person, or a stop of the daemon.
- **Storage and streaming** decides the `runs` projection (in the `append` transaction or behind the
  log), the retention rule for the log, and the schema rule for tables that hold threads.
- **The upstream pull request** can report three contract points that cost work outside TanStack AI:
  `console.error` as a requirement, global error classes as the rejection, and no shipped SQL store.
