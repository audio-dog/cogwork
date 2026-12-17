# The numbers of the Thread store measurement: one thread

[The result note](./thread-store-measurements.md) has the answer and the decisions.
[The second file](./thread-store-measurements-many-threads.md) has the threads that stream at the
same time, and the rebuild. `thread-store-measurements/tables.sh` made each table from the files in
`thread-store-measurements/results/`, and `thread-store-measurements/run.sh` made those files. Each
number here ran.

- **Tools.** "Harness": the adapter gives each tool call with its result, as a Harness does. This
  is the shape of a Cogwork thread. "engine": `chat()` of `@tanstack/ai` runs each tool. Cogwork
  does not use that shape; it is the upper limit.
- **Limits.** The value of `log.saveSnapshotAfter`. The default is 1 MB or 5 minutes.
- **The pragmas** of each run in this file are those that the result note decides: `journal_mode=WAL`,
  `synchronous=NORMAL`, `checkpoint_fullfsync=ON` and `auto_vacuum=INCREMENTAL`.
- **"12 (10 to 15)"** is the median of the runs, then the smallest and the largest run.
- **Blocked** is how late a timer of 1 ms fires: the time for which the event loop did no other
  work.
- 1 MB is 1,000,000 bytes.

## 1. The bytes of one turn

One turn: 30 tool calls, an input of 1.3 KB and a result of 2.5 KB for each call, 3 KB of reply
text in 6 parts, and 3 KB of reasoning. That is 120,000 bytes of content by these sizes. The JSON
of one input is about 1.45 KB, so the last column is about 4 % too large.

| Variant                                                         | Records | Log bytes | Log bytes for each content byte |
| --------------------------------------------------------------- | ------- | --------- | ------------------------------- |
| harness: the Harness ran the tools; no wait between deltas      | 160     | 267855    | 2.23                            |
| engine: the engine runs the tools; no wait between deltas       | 370     | 667369    | 5.56                            |
| paced: the Harness ran the tools; 10 ms between two deltas      | 367     | 320756    | 2.67                            |
| cumulative: as harness, with the text so far in each text delta | 160     | 265297    | 2.21                            |

The record types of the first two variants. An event type is a `harness.event` record. A type with
less than 2,000 bytes in the two variants is in the row "Other".

| Record type                 | Harness: records | Harness: bytes | engine: records | engine: bytes |
| --------------------------- | ---------------- | -------------- | --------------- | ------------- |
| `TOOL_CALL_END`             | 30               | 97090          | 30              | 97090         |
| `TOOL_CALL_RESULT`          | 30               | 86619          | 30              | 85227         |
| `TOOL_CALL_ARGS`            | 30               | 52404          | 30              | 52404         |
| `TOOL_CALL_START`           | 30               | 8690           | 30              | 8690          |
| `harness.transcript`        | 2                | 6907           | 62              | 293863        |
| `TEXT_MESSAGE_CONTENT`      | 6                | 4625           | 6               | 4625          |
| `REASONING_MESSAGE_CONTENT` | 1                | 3366           | 1               | 3366          |
| `CUSTOM`                    | 6                | 1751           | 36              | 14302         |
| `RUN_FINISHED`              | 1                | 383            | 31              | 12136         |
| `harness.usage`             | 1                | 200            | 31              | 6200          |
| `harness.tool.result`       | 0                | 0              | 30              | 81009         |
| `harness.tool.started`      | 0                | 0              | 30              | 2630          |
| Other (13 types)            | 23               | 5820           | 23              | 5827          |
| **Total**                   | 160              | 267855         | 370             | 667369        |

How many times the log of one turn holds one text, and in which record types.

| Content     | Tools   | Copies | In                                                                    |
| ----------- | ------- | ------ | --------------------------------------------------------------------- |
| Reply text  | Harness | 2      | `TEXT_MESSAGE_CONTENT` 1, `harness.transcript` 1                      |
| Reply text  | engine  | 2      | `TEXT_MESSAGE_CONTENT` 1, `harness.transcript` 1                      |
| Tool input  | Harness | 3      | `TOOL_CALL_ARGS` 1, `TOOL_CALL_END` 2                                 |
| Tool input  | engine  | 5      | `TOOL_CALL_ARGS` 1, `TOOL_CALL_END` 2, `harness.transcript` 2         |
| Tool result | Harness | 1      | `TOOL_CALL_RESULT` 1                                                  |
| Tool result | engine  | 4      | `harness.tool.result` 1, `TOOL_CALL_RESULT` 1, `harness.transcript` 2 |

## 2. A thread log of 1 MB, 10 MB and 50 MB

One host built each thread to a mark from turns of the shape above, with no wait between two
deltas, and a new host continued to the next mark. In the last row, a new host opened the thread
for each turn. A build takes less than one minute, so the 5 minutes of the default limit did not
pass in any run: each snapshot here is from the byte limit.

- **Snapshot %** is the size of the last snapshot as a part of the log.
- **Write ms** is the time of the `putSnapshot` call: the median of the last five, then the
  largest of them.
- **Snapshot bytes, WAL bytes, File bytes** are for each byte of the log: the snapshot bytes that
  the host wrote in all, the bytes that SQLite wrote to the WAL file, and the size of the database
  file. A checkpoint writes each changed page one more time to the database file.

| Tools   | Limits     | Hosts             | Log MB | Turns | Records | Snapshots | Turns for each | Snapshot MB | Snapshot % | Write ms    | Snapshot bytes | WAL bytes | File bytes |
| ------- | ---------- | ----------------- | ------ | ----- | ------- | --------- | -------------- | ----------- | ---------- | ----------- | -------------- | --------- | ---------- |
| Harness | default    | one for each mark | 1.1    | 4     | 641     | 1         | 4              | 0.03        | 2.4        | 0.3 (0.3)   | 0.02           | 9.67      | 1.54       |
| Harness | default    | one for each mark | 10.2   | 38    | 6082    | 10        | 3.8            | 0.29        | 2.8        | 0.4 (0.4)   | 0.16           | 10.07     | 1.5        |
| Harness | default    | one for each mark | 50.2   | 187   | 29923   | 49        | 3.82           | 1.39        | 2.8        | 1.6 (2.9)   | 0.7            | 11.04     | 1.48       |
| Harness | 8 MB, 24 h | one for each mark | 47     | 175   | 28001   | 5         | 35             | 1.14        | 2.4        | 0.9 (1.4)   | 0.07           | 9.93      | 1.48       |
| Harness | 8 MB, 24 h | one for each mark | 50.2   | 187   | 29922   | 5         | 37.4           | 1.14        | 2.3        | 0.9 (1.4)   | 0.07           | 9.92      | 1.48       |
| engine  | default    | one for each mark | 1.3    | 2     | 741     | 1         | 2              | 0.24        | 18.2       | 0.6 (0.6)   | 0.18           | 9.92      | 1.59       |
| engine  | default    | one for each mark | 10     | 15    | 5552    | 9         | 1.67           | 2.07        | 20.6       | 2.3 (3.4)   | 1.06           | 11.52     | 1.67       |
| engine  | default    | one for each mark | 50.1   | 75    | 27753   | 49        | 1.53           | 11.08       | 22.1       | 21.7 (23.6) | 5.61           | 16.54     | 1.8        |
| engine  | 8 MB, 24 h | one for each mark | 47.5   | 71    | 26271   | 5         | 14.2           | 8.86        | 18.7       | 11.4 (25.9) | 0.56           | 10.77     | 1.55       |
| engine  | 8 MB, 24 h | one for each mark | 50.1   | 75    | 27752   | 5         | 15             | 8.86        | 17.7       | 11.4 (25.9) | 0.53           | 10.73     | 1.54       |
| Harness | default    | one for each turn | 10.2   | 38    | 6118    | 0         | -              | 0           | 0          | 0 (0)       | 0              | 9.89      | 1.46       |

The same runs: the time of each store call, and the event loop. Each number is from one run, from
the start of the thread to the mark. "p95" is the 95th percentile. The automatic checkpoint of
SQLite was off, because the script counts the WAL bytes. The script made a checkpoint at the end of
a turn when the WAL file had 4 MB or more, which is the size at which the automatic one starts. So
a checkpoint here is larger than an automatic one, and no `append` here includes a checkpoint. The
second file has the automatic checkpoint. The last column gives a block the cause of the store call
that it overlaps.

| Tools   | Limits     | Hosts             | Log MB | Appends | Append ms: median | p95  | largest | Checkpoints | Checkpoint ms: median | largest | Blocked more than 50 ms      |
| ------- | ---------- | ----------------- | ------ | ------- | ----------------- | ---- | ------- | ----------- | --------------------- | ------- | ---------------------------- |
| Harness | default    | one for each mark | 1.1    | 489     | 0.1               | 0.21 | 0.94    | 3           | 11.19                 | 41.94   | none                         |
| Harness | default    | one for each mark | 10.2   | 4638    | 0.07              | 0.17 | 6.94    | 21          | 10.88                 | 52.19   | checkpoint: 1, largest 51 ms |
| Harness | default    | one for each mark | 50.2   | 22817   | 0.06              | 0.13 | 6.94    | 97          | 10.89                 | 52.19   | checkpoint: 1, largest 51 ms |
| Harness | 8 MB, 24 h | one for each mark | 47     | 21351   | 0.06              | 0.11 | 47.96   | 88          | 10.19                 | 50.75   | none                         |
| Harness | 8 MB, 24 h | one for each mark | 50.2   | 22816   | 0.06              | 0.11 | 47.96   | 95          | 10.12                 | 50.75   | none                         |
| engine  | default    | one for each mark | 1.3    | 665     | 0.08              | 0.15 | 0.49    | 3           | 10.4                  | 14.5    | none                         |
| engine  | default    | one for each mark | 10     | 4982    | 0.06              | 0.12 | 3.42    | 17          | 13.1                  | 16.11   | none                         |
| engine  | default    | one for each mark | 50.1   | 24903   | 0.06              | 0.12 | 3.42    | 78          | 15.03                 | 41.3    | snapshot: 4, largest 69 ms   |
| engine  | 8 MB, 24 h | one for each mark | 47.5   | 23573   | 0.06              | 0.13 | 8.27    | 72          | 11.09                 | 20.26   | none                         |
| engine  | 8 MB, 24 h | one for each mark | 50.1   | 24902   | 0.06              | 0.13 | 8.27    | 77          | 11.07                 | 20.26   | none                         |
| Harness | default    | one for each turn | 10.2   | 4674    | 0.06              | 0.12 | 0.53    | 20          | 10.15                 | 12.33   | none                         |

## 3. The open of a thread

Each open ran in a new process, on a new copy of the store file. The copy is in the file cache of
the operating system, so no number here includes a read from the drive. "No snapshot": the script
removed the snapshot row first, so the host reads each record. "Tail" is the number of records
after the snapshot. "Heap" is the growth of the JavaScript heap from before the open to after it,
after a garbage collection. About 0.6 MB of it is the host and not the thread.

| Tools   | Limits     | Log MB | Snapshot MB | Tail | Open ms        | Blocked ms    | Heap MB | No snapshot: open ms | No snapshot: blocked ms |
| ------- | ---------- | ------ | ----------- | ---- | -------------- | ------------- | ------- | -------------------- | ----------------------- |
| Harness | default    | 1.07   | 0.03        | 43   | 13 (12 to 13)  | 12 (11 to 12) | 0.7     | 15 (15 to 16)        | 9 (8 to 9)              |
| Harness | default    | 10.19  | 0.29        | 59   | 13 (13 to 14)  | 12 (12 to 13) | 1       | 39 (39 to 42)        | 7 (6 to 7)              |
| Harness | default    | 50.23  | 1.39        | 572  | 19 (19 to 20)  | 9 (8 to 10)   | 2.3     | 123 (120 to 125)     | 7 (6 to 7)              |
| Harness | 8 MB, 24 h | 47.01  | 1.14        | 4165 | 36 (34 to 38)  | 8 (7 to 8)    | 2.5     | -                    | -                       |
| Harness | 8 MB, 24 h | 50.23  | 1.14        | 6086 | 43 (41 to 49)  | 8 (7 to 8)    | 2.6     | -                    | -                       |
| engine  | default    | 1.33   | 0.24        | 135  | 14 (13 to 15)  | 13 (13 to 14) | 1       | 16 (16 to 17)        | 6 (6 to 6)              |
| engine  | default    | 10.02  | 2.07        | 375  | 21 (20 to 22)  | 10 (9 to 10)  | 3.2     | 40 (39 to 45)        | 7 (6 to 8)              |
| engine  | default    | 50.15  | 11.08       | 5    | 42 (41 to 46)  | 41 (40 to 45) | 13.1    | 159 (145 to 204)     | 8 (6 to 10)             |
| engine  | 8 MB, 24 h | 47.47  | 8.86        | 4075 | 66 (66 to 133) | 28 (28 to 43) | 12.8    | -                    | -                       |
| engine  | 8 MB, 24 h | 50.15  | 8.86        | 5556 | 76 (73 to 140) | 28 (27 to 70) | 13.5    | -                    | -                       |

## 4. The read of the last 10 turns

"Store read" is one `read` call of the `LogStore` on a new connection. "Feed" is
`host.observe(...).events({ from })` of a new host, from the first record of the turn to the last
event. The time to find that first record is not included. The 1 MB thread has less than 10 turns,
so its rows are a read of the full thread.

| Tools   | Log MB | Records | MB read | Store read ms | Feed events | Feed ms        | Blocked ms     |
| ------- | ------ | ------- | ------- | ------------- | ----------- | -------------- | -------------- |
| Harness | 1.07   | 641     | 1.07    | 7 (6 to 7)    | 605         | 8 (8 to 9)     | 3 (3 to 4)     |
| Harness | 10.19  | 1600    | 2.68    | 12 (12 to 12) | 1510        | 11 (11 to 12)  | 4 (4 to 5)     |
| Harness | 50.23  | 1600    | 2.69    | 12 (12 to 13) | 1510        | 16 (16 to 22)  | 5 (5 to 6)     |
| engine  | 1.33   | 741     | 1.33    | 9 (9 to 9)    | 423         | 8 (7 to 8)     | 4 (4 to 4)     |
| engine  | 10.02  | 3700    | 6.68    | 20 (20 to 21) | 2110        | 30 (29 to 36)  | 8 (7 to 8)     |
| engine  | 50.15  | 3700    | 6.69    | 20 (20 to 37) | 2110        | 57 (55 to 183) | 37 (36 to 134) |

## 5. The removal of a conversation

`deleteLog` on the 50 MB thread. `deleteLog` is one transaction. Then two vacuum calls: `PRAGMA
incremental_vacuum(4096)`, which is the call of the Control store, and `PRAGMA incremental_vacuum`
for the other free pages. Then one checkpoint.

| Tools   | Runs | File MB | `deleteLog` ms | Blocked ms    | File MB after | Free pages | Vacuum of 4,096 pages: ms | Vacuum of the rest: ms | Checkpoint ms | File MB at the end |
| ------- | ---- | ------- | -------------- | ------------- | ------------- | ---------- | ------------------------- | ---------------------- | ------------- | ------------------ |
| Harness | 5    | 74.4    | 30 (29 to 31)  | 29 (28 to 30) | 74.4          | 18126      | 37 (34 to 40)             | 83 (82 to 91)          | 1 (1 to 1)    | 0.07               |
| engine  | 5    | 90.45   | 25 (24 to 27)  | 24 (23 to 26) | 90.45         | 22040      | 45 (44 to 50)             | 147 (139 to 156)       | 1 (1 to 2)    | 0.07               |
