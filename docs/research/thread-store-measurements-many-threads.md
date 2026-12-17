# The numbers of the Thread store measurement: many threads

[The result note](./thread-store-measurements.md) has the answer and the decisions.
[The first file](./thread-store-measurements-one-thread.md) has the terms, and the numbers of one
thread. Each number here ran.

## 1. Threads that stream at the same time

One host and one store file. Each thread has one reader of its feed. Thread _n_ starts 13 ms
times _n_ after the first one.

- **Load.** "stream": one reply of 2,000 text deltas, 1 ms apart, so a run is about 3 seconds.
  "agent": three turns of 30 tool calls with no wait, about 0.8 MB for each thread.
- **Journal, Sync.** `journal_mode` and `synchronous`.
- **Option.** "flush": SQLite asks the drive to write its cache (`F_FULLFSYNC`), at each commit
  (`PRAGMA fullfsync`) or only at each checkpoint (`PRAGMA checkpoint_fullfsync`). "checkpoint
  worker": a worker thread with its own connection makes a passive checkpoint each 250 ms, and the
  connection of the store makes none. "same start": each thread starts in the same millisecond.
- **Appends** is the number of `append` calls of one run. **Append %** is the part of the run
  time that the `append` calls took.
- **Blocks** is the number of times that the event loop was blocked for more than 50 ms.

| Load   | Journal | Sync   | Option                       | Threads | Runs | Appends | Append ms: median   | p95                 | largest       | Append % | Blocked ms: p99     | longest          | Blocks             |
| ------ | ------- | ------ | ---------------------------- | ------- | ---- | ------- | ------------------- | ------------------- | ------------- | -------- | ------------------- | ---------------- | ------------------ |
| stream | wal     | normal | -                            | 8       | 5    | 353     | 0.19 (0.13 to 0.37) | 0.75 (0.26 to 0.88) | 4 (2 to 4)    | 4        | 1.6 (0.7 to 1.9)    | 10 (8 to 11)     | none               |
| stream | wal     | full   | -                            | 8       | 5    | 352     | 0.29 (0.17 to 0.42) | 0.97 (0.34 to 0.98) | 4 (2 to 5)    | 5        | 1.8 (0.9 to 2.8)    | 12 (9 to 13)     | none               |
| stream | delete  | normal | -                            | 8       | 5    | 360     | 0.64 (0.38 to 0.77) | 1.71 (0.68 to 2.02) | 9 (2 to 13)   | 10       | 3.6 (1.4 to 5.5)    | 19 (12 to 26)    | none               |
| stream | delete  | full   | -                            | 8       | 5    | 368     | 0.65 (0.4 to 1.26)  | 1.94 (0.6 to 2.32)  | 7 (2 to 21)   | 11       | 3.6 (1.3 to 5.3)    | 18 (11 to 21)    | none               |
| stream | wal     | normal | same start                   | 8       | 5    | 353     | 0.15 (0.09 to 0.18) | 0.73 (0.28 to 0.77) | 4 (3 to 6)    | 3        | 1.9 (1 to 2.4)      | 22 (21 to 26)    | none               |
| stream | wal     | normal | -                            | 1       | 5    | 42      | 0.49 (0.28 to 0.77) | 1.09 (0.38 to 1.25) | 1 (1 to 3)    | 1        | 0.7 (0.5 to 1.2)    | 11 (8 to 12)     | none               |
| stream | wal     | normal | -                            | 16      | 5    | 768     | 0.23 (0.09 to 0.26) | 0.57 (0.15 to 0.58) | 3 (3 to 16)   | 7        | 2.1 (1.6 to 2.4)    | 10 (8 to 34)     | none               |
| agent  | wal     | normal | -                            | 8       | 5    | 2936    | 0.06 (0.06 to 0.06) | 0.11 (0.1 to 0.11)  | 3 (3 to 6)    | 28       | 2.4 (2 to 3)        | 8 (8 to 11)      | none               |
| agent  | wal     | full   | -                            | 8       | 5    | 2936    | 0.09 (0.08 to 0.09) | 0.19 (0.15 to 0.2)  | 3 (2 to 7)    | 36       | 2.2 (2.1 to 4.3)    | 9 (9 to 11)      | none               |
| agent  | delete  | full   | -                            | 8       | 5    | 2936    | 0.35 (0.34 to 0.37) | 0.55 (0.51 to 0.91) | 12 (3 to 25)  | 66       | 5.4 (5.1 to 6.3)    | 22 (11 to 25)    | none               |
| stream | wal     | normal | flush at each checkpoint     | 8       | 5    | 367     | 0.31 (0.11 to 0.36) | 0.74 (0.19 to 0.83) | 21 (12 to 26) | 5        | 1.4 (0.7 to 1.8)    | 21 (12 to 27)    | none               |
| agent  | wal     | normal | flush at each checkpoint     | 8       | 5    | 2936    | 0.06 (0.06 to 0.06) | 0.12 (0.1 to 0.13)  | 12 (10 to 15) | 41       | 9.3 (9 to 12.1)     | 16 (16 to 19)    | none               |
| stream | wal     | full   | flush at each commit         | 8       | 5    | 394     | 4 (3.93 to 4.08)    | 5.15 (4.67 to 5.53) | 16 (8 to 34)  | 38       | 21.5 (16.3 to 21.8) | 194 (177 to 263) | 29, in 5 of 5 runs |
| stream | wal     | normal | checkpoint worker            | 8       | 5    | 360     | 0.27 (0.12 to 0.4)  | 0.71 (0.21 to 0.74) | 1 (1 to 2)    | 4        | 1.5 (0.6 to 2)      | 10 (8 to 12)     | none               |
| stream | wal     | normal | checkpoint worker with flush | 8       | 5    | 360     | 0.23 (0.11 to 0.46) | 0.72 (0.22 to 0.74) | 1 (1 to 2)    | 4        | 1.4 (0.7 to 1.8)    | 9 (9 to 11)      | none               |

The same, while a worker thread writes files to the folder of the store: 16 MB with an `fsync`,
then 200 small files, again and again. The first row is the control of the same rounds.

| Load   | Journal | Sync   | Option                              | Threads | Runs | Appends | Append ms: median   | p95                 | largest       | Append % | Blocked ms: p99  | longest       | Blocks |
| ------ | ------- | ------ | ----------------------------------- | ------- | ---- | ------- | ------------------- | ------------------- | ------------- | -------- | ---------------- | ------------- | ------ |
| stream | wal     | normal | -                                   | 8       | 3    | 376     | 0.44 (0.24 to 0.46) | 0.72 (0.61 to 0.81) | 2 (2 to 3)    | 5        | 1.5 (1.4 to 1.6) | 12 (10 to 13) | none   |
| stream | wal     | normal | disk load                           | 8       | 3    | 374     | 0.15 (0.13 to 0.15) | 4.9 (1.39 to 5.72)  | 8 (8 to 9)    | 9        | 5.1 (2.5 to 6.2) | 16 (14 to 16) | none   |
| stream | wal     | normal | flush at each checkpoint            | 8       | 3    | 376     | 0.31 (0.23 to 0.45) | 0.72 (0.68 to 0.73) | 13 (9 to 14)  | 5        | 1.6 (1.4 to 1.7) | 14 (11 to 15) | none   |
| stream | wal     | normal | flush at each checkpoint, disk load | 8       | 3    | 376     | 0.15 (0.15 to 0.15) | 4.78 (0.89 to 5.37) | 17 (17 to 18) | 10       | 5.1 (2.4 to 5.6) | 19 (17 to 21) | none   |
| stream | wal     | full   | disk load                           | 8       | 3    | 373     | 0.23 (0.22 to 0.26) | 5.46 (1.98 to 6.06) | 12 (8 to 13)  | 11       | 5.9 (3.7 to 6.7) | 16 (16 to 17) | none   |
| stream | delete  | full   | disk load                           | 8       | 3    | 392     | 0.6 (0.59 to 0.65)  | 6.92 (6.09 to 7.35) | 12 (12 to 13) | 19       | 7.9 (6.7 to 8.2) | 18 (18 to 22) | none   |
| stream | wal     | normal | checkpoint worker, disk load        | 8       | 3    | 368     | 0.17 (0.15 to 0.2)  | 0.86 (0.43 to 1.25) | 7 (6 to 8)    | 5        | 2.2 (1.4 to 3.1) | 14 (13 to 15) | none   |

The checkpoint worker of the rows above.

| Option                       | Checkpoint in the worker, ms: median | largest       | WAL file at the end, MB |
| ---------------------------- | ------------------------------------ | ------------- | ----------------------- |
| checkpoint worker with flush | 7.9 (7.8 to 8.3)                     | 12 (10 to 15) | 2.5 (2 to 2.9)          |
| checkpoint worker            | 0.6 (0.3 to 1)                       | 3 (1 to 6)    | 1.9 (1.7 to 2.5)        |
| checkpoint worker, disk load | 0.6 (0.6 to 0.7)                     | 7 (7 to 9)    | 1.8 (1.8 to 2.1)        |

## 2. The rebuild of the derived tables

A store file of 1 GB: copies of the 10 MB thread. One replay reads each record in pages. It writes
one row for each turn, one summary for each thread, and an FTS5 index with the trigram tokenizer of
the user messages and the reply texts. Each page is one transaction, and the event loop turns
after each page. The same process made the store file some seconds before, so the file is in the
file cache of the operating system.

| Search | Page rows | Store MB | Threads | Records | Log MB | Indexed text MB | Seconds | Log MB for each second | Blocked ms | Derived MB |
| ------ | --------- | -------- | ------- | ------- | ------ | --------------- | ------- | ---------------------- | ---------- | ---------- |
| yes    | 500       | 1011.18  | 68      | 413576  | 693.19 | 8.5             | 3.45    | 200.91                 | 39         | 48.42      |
| no     | 500       | 1011.18  | 68      | 413576  | 693.19 | 0               | 1.39    | 499.52                 | 9          | 0.41       |
| yes    | 500       | 1011.18  | 68      | 413576  | 693.19 | 8.5             | 3.89    | 178.18                 | 47         | 48.42      |
| yes    | 100       | 1011.18  | 68      | 413576  | 693.19 | 8.5             | 4.5     | 153.93                 | 26         | 48.29      |
