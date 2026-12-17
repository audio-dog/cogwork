# Measurement: the Thread store with a long thread, and with eight threads that stream

Date: 2026-12-17. Ticket:
[Measure the Thread store with a long thread and with eight threads that stream](https://github.com/audio-dog/cogwork/issues/1729).
Branch: `research/1729-thread-store-measurements`, from `prototype/1522-harness-log-store`. This
branch does not merge.

Labels: **[R]** ran, **[S]** read in source, **[D]** read in docs, **[I]** inference. Versions:
`@tanstack/ai-harness` 0.8.0 and `@tanstack/ai` 1.12.0 (the two with the Cogwork patch),
`@tanstack/ai-persistence` 1.2.0, `effect` 4.2.1, Node 26.13.0 with SQLite 3.54.0, t3code at
`61ee644f`. Machine: Apple M5 Pro, 18 cores, 24 GB, macOS 26.5.2, the internal drive.

The numbers: [one thread](./thread-store-measurements-one-thread.md) and
[many threads](./thread-store-measurements-many-threads.md). The scripts:
`packages/engine/src/thread-measure-*.ts`, and `run.sh` and `tables.sh` in
`docs/research/thread-store-measurements/`.

**The words.** A **thread** is one conversation. The **Thread store** is the file `threads.db`
(ADR 0056). A **Harness** is an external coding-agent CLI. The **host** is the object of
`@tanstack/ai-harness` that opens a thread and writes its **log**: one record for each event. A
**snapshot** is the state of a thread that the host saves, so that the next open reads only the
records after it. The **WAL file** is the file to which SQLite writes first, and a **checkpoint**
copies it into the database file. The **event loop** is the one thread that runs all the
JavaScript of the daemon: while a store call runs, the daemon does no other work.

**Answer.** On a quiet machine, the Thread store is fast on the event loop of the daemon, and it
needs no worker thread. With eight threads that stream, one `append` takes 0.74 ms at the 95th
percentile, and all the appends take 5 % of the time. A thread of 50 MB opens in 19 ms, and the
store reads its last 10 turns in 12 ms. The snapshot of a Cogwork thread is small, 2.8 % of the
log, because a Harness runs its own tools. Thus the risk that ADR 0056 names is small. Two results
are new. The limits of the snapshot start again each time a host opens the thread, so a thread of
short visits gets no snapshot. And a busy drive makes the 95th percentile of an `append` 4.8 ms;
a checkpoint worker of about 20 lines corrects that.

## 1. The targets

Each result is with the pragmas of section 2, on a quiet machine [R].

| Target                                                     | Result                                                                                       | Met                           |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------- |
| An `append` takes less than 2 ms at the 95th percentile    | 0.74 ms (0.19 to 0.83 in five runs), eight threads. 4.78 ms (0.89 to 5.37) with a busy drive | Yes. No with the busy drive   |
| The last 10 turns of the 50 MB thread, in less than 150 ms | 12 ms for the read of the store. 16 ms through the feed of a new host                        | Yes                           |
| No call blocks the event loop for more than 50 ms          | See the list                                                                                 | Yes, with the two cases below |

The longest block of each call [R]:

- **`append` with the automatic checkpoint,** eight threads: 27 ms in the worst of 13 runs. With
  the busy drive: 21 ms in the worst of 3 runs.
- **A checkpoint of a WAL file of 4 MB or more,** in the build of the 50 MB thread: 11 ms at the
  median, 25 ms at the 95th percentile, and **one of 97 blocked for 51 ms.** These checkpoints are
  larger than the automatic one (5.7 MB on average).
- **`putSnapshot`** of the 50 MB thread: 1.6 ms in the store, and no block of more than 50 ms.
- **The open** of the 50 MB thread: 9 ms. **The read** of its last 10 turns: 5 ms.
- **`deleteLog`** of the 50 MB thread: 29 ms. The time is 0.6 ms for each MB, so a thread of more
  than about 80 MB passes 50 ms [I].
- **A vacuum of 4,096 pages** after that `deleteLog`: 33 to 49 ms. **A vacuum of all the other
  pages in one call: 81 to 155 ms. Not met.** TM-05 gives the bound.
- **One page of the rebuild** (500 records in one transaction): 47 ms. With 100 records: 26 ms.
- **When the engine runs the tools** (not a Cogwork thread), at 50 MB: four blocks of more than
  50 ms that overlap a snapshot write, 69 ms at most.

## 2. Decisions

Each one is for the chat and for the AFK system (the mark S of the map). The names in bold at the
end of a reason are heuristics of `docs/agents/technical-disposition.md`.

- **TM-01. `log.saveSnapshotAfter` keeps the default of the package: 1 MB or 5 minutes.** Cogwork
  sets no value. Reason: section 3. The default costs 0.70 snapshot bytes for each byte of the
  log, and the appends cost about 10 bytes of WAL file. A larger value saves little, and it makes
  the snapshot more rare where it is already too rare. **Weigh the cost at scale, the benefit at
  the margin.**
- **TM-02. The Thread store has no worker thread in the first build.** Each call runs on the event
  loop of the daemon, through the `SqlClient` of the engine. Reason: section 4. With a quiet
  drive, each `append` target is met on the event loop. A writer worker makes no call faster; it
  moves the wait. The one case that a worker corrects is the busy drive, and there the small
  checkpoint worker is sufficient. The `LogStore` is a Promise interface, so a worker can go
  behind it later with no change for a caller. **Complexity is earned by depth.**
- **TM-03. `synchronous=NORMAL`.** `journal_mode=WAL` is SS-13, and the numbers agree with it.
  Reason: with NORMAL in WAL mode, a commit does no sync and a checkpoint does [D, sqlite.org
  `pragma.html`]. FULL adds a sync to each commit. On macOS that sync does not make the drive
  write its cache [D, `man 2 fsync`], so FULL gives no more safety there [I]. The pragma that
  does, `fullfsync`, costs 4.0 ms for the median `append` and 29 blocks of more than 50 ms in five
  runs [R]. t3code uses NORMAL [S, `Sqlite.ts`].
- **TM-04. `checkpoint_fullfsync=ON`:** at each checkpoint, SQLite asks the drive to write its
  cache. Reason: without it, macOS can report a sync as done before the drive has the data [D],
  and the file holds each conversation. The price [R]: a checkpoint takes about 8 ms and not 0.6
  ms (the checkpoint worker table), and the blocks are those of section 1: none of more than 50 ms
  in 13 runs with eight threads, and one of 51 ms in 97 large checkpoints. t3code sets it [S].
  Only macOS has this sync [D].
- **TM-05. `auto_vacuum=INCREMENTAL`, and each vacuum call has a page count.**
  `wal_autocheckpoint` keeps its default of 1,000 pages. Reason: after `deleteLog`, the file keeps
  its 74.4 MB as 18,126 free pages, and the vacuum makes it 0.07 MB [R]. The Control store calls
  `incremental_vacuum(4096)` [S, `control-store.ts`]. In the Thread store that call blocks for 33
  to 49 ms [R], so the count must be smaller: 2,000 pages are about 20 ms [I]. **Bound the
  resource, not the axis.**

**An inference to accept (TM-A1).** With TM-03, a crash of the daemon loses nothing. A power loss
or a crash of the operating system can lose the last records, and the file stays correct [D]: "A
transaction committed in WAL mode with synchronous=NORMAL might roll back following a power loss
or system crash." The part at risk is the WAL file since the last checkpoint: about 4 MB, which is
about 0.4 MB of log for all threads together [I, from R]. The Harness keeps its own session file.

## 3. The snapshot

- **The size [R].** When the Harness runs the tools, the snapshot is 2.4 to 2.8 % of the log: 0.29
  MB at 10 MB and 1.39 MB at 50 MB, which is 7.5 KB for each turn. The transcript of such a turn
  has the user message and the reply text, not the tool calls. When the engine runs the tools, the
  transcript has each tool call two times, and the snapshot is 18 to 22 % of the log: 11.08 MB at
  50 MB.
- **How often.** With the byte limit alone, a host writes a snapshot for each 1.0 MB of log: 49
  for 50 MB, one for each 3.8 turns of 30 tool calls [R]. No run was long enough for the 5
  minutes. In real time they come first: a turn of more than 5 minutes gets its own snapshot, so
  the count can be one for each turn, about four times as many [S, I].
- **The cost of the default [R].** One write of 1.39 MB takes 1.6 ms in the store. The 49 writes
  are 35 MB in all, and they add 1.1 bytes of WAL file for each byte of the log. The cost grows
  with the square of the thread, because each write holds the full state [I].
- **The limits start again at each open [S, R].** The byte count and the start of the 5 minutes
  are fields of the object that the host makes when it opens a log (`bytesSinceSnapshot`,
  `firstUnsnapshottedAt` in `log.ts`). They start empty, and the records that the open reads do not
  count. The host drops the object when the session closes, 60 seconds after it is idle and no
  handle holds it [S, `closeIdleSessionsAfterMs`]. In the run with a new host for each turn, 38
  turns and 10.2 MB got no snapshot. With one host for each mark, the same thread got 10.
- **What that means for Cogwork [I].** The live Session of ADR 0061 holds one handle of the
  package session while its Harness process lives. The process stops 2 minutes after its work
  ends. So the limits count one visit, and a thread gets no snapshot when each visit writes less
  than 1 MB and ends less than 5 minutes after its first record.
- **The cost of no snapshot [R].** The open then reads each record: 2.4 ms for each MB, 123 ms at
  50 MB against 19 ms with a snapshot. The read is in pages of 500 records, and the longest block
  is 7 ms. So the cost is time for the person who opens the thread, and not a block of the daemon.
- **8 MB and 24 hours [R].** Five snapshots for 50 MB and 0.07 bytes for each byte of the log. The
  open takes 43 ms, because it reads 6,086 records after the snapshot. The second host of that run
  wrote no snapshot in its 3 MB, for the reason above.
- **The memory [R, S].** The open 50 MB thread adds 2.3 MB to the heap. A session also keeps at
  most 8 MB of events for the feed [S, `maxEventBytesInMemory`].
- **When to change TM-01.** Only when one snapshot write blocks for too long. At 11 MB of snapshot
  the write takes 22 ms in the store, and four blocks of more than 50 ms overlap such a write [R].
  A Cogwork thread has such a snapshot at about 400 MB of log [I]. No value of the limits makes
  one write smaller. A larger `bytes` only makes the write more rare.

## 4. Eight threads, and the worker

Each number is the 95th percentile of an `append` in five runs, without the flush of TM-04 if the
text does not say "decided pragmas" [R].

- **The journal and `synchronous`.** WAL with NORMAL 0.75 ms, WAL with FULL 0.97 ms,
  `journal_mode=delete` with NORMAL 1.71 ms and with FULL 1.94 ms. The decided pragmas: 0.74 ms. No
  run has a block of more than 50 ms.
- **More threads cost no more for each call.** Sixteen threads: 0.57 ms, and the appends take 7 %
  of the time. One thread: 1.09 ms, which agrees with the log store prototype. With one thread, an
  `append` comes each 57 ms into code that is not warm [I].
- **Larger records.** Eight threads that each run three turns of 30 tool calls with no wait, the
  decided pragmas: 0.12 ms, and 41 % of the time. That load is many times faster than a real
  Harness.
- **A busy drive.** While a second thread of the process writes 16 MB files with `fsync`, three
  runs: 4.9 ms with WAL and NORMAL, 4.78 ms with the decided pragmas, 5.46 ms with FULL, 6.92 ms
  with `delete` and FULL. The longest block is 22 ms, and no run has a block of more than 50 ms.
  The appends that are slow wait for a checkpoint [I].
- **A checkpoint worker.** A worker thread with its own connection makes each checkpoint. With a
  quiet drive it changes little: 0.71 ms, and 10 ms for the longest block. With the flush of
  TM-04 in the worker: 0.72 ms and 9 ms. With the busy drive, and no flush, it lowers the 95th
  percentile from 4.9 to 0.86 ms. It is about 20 lines in the script. The WAL file stayed below 3
  MB. The worker with the flush and the busy drive did not run.
- **The price of a writer worker [S].** The SQLite client of t3code, with a reader worker and a
  writer worker, has 1,153 lines (`nodeSqliteClient.ts`). The projector of SS-30 writes in the
  transaction of the `append`, so it must then run in the worker [I].
- **The order of steps, if the spans of the store show blocks on a real machine:** first the
  checkpoint worker, then a writer worker. The engine names a span for each service method (ADR
  0020), so the build gets these numbers from the machine of the maintainer with no new code.

## 5. The bytes of a turn, and the estimate

- **One turn of 30 tool calls** has about 120 KB of content and 268 KB of log: 2.2 bytes for each
  content byte. With 10 ms between two deltas it is 321 KB (2.7), mostly because the host then
  writes 210 `TOOL_CALL_ARGS` records and not 30 [R].
- **The estimate of ADR 0056 is correct for the log.** Its source says 0.2 MB of content for each
  Run (the resolution of the storage and streaming grill). That gives 0.45 to 0.53 MB of log [I].
  The database file is 1.48 times the log [R], so a long agent session is 0.7 to 0.8 MB of file.
- **The records that hold the input of a tool call are 56 % of the log** (149 of 268 KB, for 39 KB
  of inputs). The log holds an input three times: in the `TOOL_CALL_ARGS` deltas, and two times in
  `TOOL_CALL_END`, as `input` and as the string `metadata.tanstack.args` [R]. `@tanstack/ai` writes
  both fields [S, `normalize-stream-chunk.ts`, `restore-inbound-chunk.ts`].
- **The copies [R].** The reply text: 2. The result of a tool call: 1 when the Harness runs the
  tool, and 4 when the engine runs it. The ticket said 3.
- **SQLite writes about 10 bytes to the WAL file for each byte of the log [R].** Each `append` is
  one transaction of about 2 KB, and it changes five or six pages of 4 KB [I]. So a 50 MB thread
  is 550 MB of writes, and an automatic checkpoint comes for each 0.4 MB of log [I].
- **The rebuild [R].** A replay of a 1 GB store (693 MB of log, 413,576 records) takes 3.5 to 3.9
  seconds with the search index, and 1.4 seconds without it. The trigram index is 48 MB for 8.5 MB
  of text.

## 6. Limits of this measurement

- **A quiet machine.** The 1-minute load average was 2.3 to 5.1. Two earlier passes on the same
  day ran with `synchronous=FULL`. The first one gave times 2 to 5 times as large as the second
  one: for example 7 to 13 seconds for the rebuild against 2.5 to 2.9. Other agents worked on the
  machine in the first pass; the cause is not known. The files of the two passes are not on the
  branch. **Test what fails silently:** the spans of the store calls decide this on a real machine.
- **A scripted adapter,** not a Harness. It gives the four tool events of a call in one stream, as
  the translator of `@tanstack/ai-claude-code` 1.2.0 does [S]. The adapters that Cogwork owns can
  give other events.
- **A warm file cache.** No open, read or rebuild here includes a read from the drive.
- **The projector** of SS-30 is not in the `append` numbers.
- **The 5-minute limit** did not run. It is read in source.
- **A reader of old records** while eight threads write. Each reader here was at the live end.
- **Linux and Windows,** and a drive that is not the internal one. On Linux a plain `fsync` is a
  real flush, so FULL costs more there [I].
- **A power loss.** TM-03, TM-04 and TM-A1 are from docs.
- **A thread of more than 50 MB,** and the other tables of the Thread store.
- **The lint.** The scripts pass the type check and the formatter. They have about 75 errors of
  the Effect rules of `pnpm format-and-lint` (async functions, `Date.now`, Node built-ins, a
  timer). They are Promise scripts at the edge of a process, on a branch that does not merge.

## 7. For the build

- `deleteLog` is one transaction: 0.6 ms for each MB. For a thread of more than about 80 MB, the
  store can mark the log as deleted and then remove the records in ranges [I, did not run].
- The rebuild can run at the start of the daemon: 3.4 to 3.9 seconds for each GB of the store
  file. A page of 100 records keeps the longest block at 26 ms; a page of 500 gives 47 ms.
- If the open of a long thread with no snapshot is too slow, the host can keep an idle session
  for longer (`lifecycle.closeIdleSessionsAfterMs`) [S]. This note does not decide it.

## 8. For the maintainers of TanStack AI

For
[Open the pull request for the live turn against TanStack AI](https://github.com/audio-dog/cogwork/issues/1696).
That ticket has the earlier points; these give the numbers for two of them, and two new points.

1. **New: the limits of `saveSnapshotAfter` count from the open of a log, not from its last
   snapshot.** A thread that opens, runs a short turn and closes gets no snapshot, and each open
   reads more records [S, R]. A count of the records that `loadLogState` reads after the snapshot
   corrects it [I].
2. **A snapshot holds the full transcript, so each write is larger than the one before.** It is
   2.8 % of the log when the adapter runs the tools and 22 % when `chat()` runs them [R]. No limit
   bounds the cost of one write.
3. **New: the log holds the input of a tool call three times,** and the records that hold it are
   56 % of the log of a turn with tools [R]. `TOOL_CALL_END` has it as `input` and as
   `metadata.tanstack.args`.
4. **A correction: the log holds a tool result one time when the adapter runs the tool, and four
   times when `chat()` runs it** (`harness.tool.result`, `TOOL_CALL_RESULT`, and two times in
   `harness.transcript`) [R]. The reply text is there two times.
