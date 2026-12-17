#!/usr/bin/env bash
# Usage: docs/research/thread-store-measurements/tables.sh
# Writes the two files of numbers beside the result note, from the files in results/.
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
root=$(git -C "$here" rev-parse --show-toplevel)
one_thread_file=$root/docs/research/thread-store-measurements-one-thread.md
many_threads_file=$root/docs/research/thread-store-measurements-many-threads.md
cd "$here/results"

library='
def median:
  sort
  | if length == 0 then null
    elif length % 2 == 1 then .[(length - 1) / 2]
    else (.[length / 2 - 1] + .[length / 2]) / 2 end;
def fixed($digits): if . == null then "-" else (. * pow(10; $digits) | round) / pow(10; $digits) end;
def spread($digits): "\(median | fixed($digits)) (\(min | fixed($digits)) to \(max | fixed($digits)))";
def row: "| " + (map(tostring) | join(" | ")) + " |";
def tools: if . == "engine" then "engine" else "Harness" end;
def limits: if . == null then "default" else "8 MB, 24 h" end;
def hosts: if . == "all" then "one for each mark" else "one for each turn" end;
def store:
  capture("thread-(?<tools>[a-z]+)(-snapshot-(?<bytes>[0-9]+))?-(?<mark>[0-9]+)mb")
  | {tools: (.tools | tools), limits: (.bytes | limits), mark: (.mark | tonumber)};
def by_store: group_by(.store) | sort_by(.[0].store | store | [.tools, .limits != "default", .mark]);
def holders: to_entries | map("`\(.key | ltrimstr("harness.event "))` \(.value)") | join(", ");
def copies: [.[]] | add;
'

table() {
  jq -r -s "$library $1" "${@:2}"
}

one_thread() {
  cat << 'TEXT'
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

| Variant | Records | Log bytes | Log bytes for each content byte |
| --- | --- | --- | --- |
TEXT
  table '.[] | [.label, .records, .totalBytes, .logBytesForEachContentByte] | row' turn-bytes.jsonl

  cat << 'TEXT'

The record types of the first two variants. An event type is a `harness.event` record. A type with
less than 2,000 bytes in the two variants is in the row "Other".

| Record type | Harness: records | Harness: bytes | engine: records | engine: bytes |
| --- | --- | --- | --- | --- |
TEXT
  table '
    (map(select(.label | startswith("harness")))[0].byKind) as $harness
    | (map(select(.label | startswith("engine")))[0].byKind) as $engine
    | ([$harness, $engine] | map(keys) | add | unique
        | map({kind: ., harness: ($harness[.] // {records: 0, bytes: 0}), engine: ($engine[.] // {records: 0, bytes: 0})})
        | sort_by(-.harness.bytes, -.engine.bytes)) as $kinds
    | ($kinds | map(select(.harness.bytes >= 2000 or .engine.bytes >= 2000))) as $large
    | ($kinds | map(select(.harness.bytes < 2000 and .engine.bytes < 2000))) as $small
    | ($large[] | ["`\(.kind | ltrimstr("harness.event "))`", .harness.records, .harness.bytes, .engine.records, .engine.bytes] | row),
      (["Other (\($small | length) types)",
        ($small | map(.harness.records) | add), ($small | map(.harness.bytes) | add),
        ($small | map(.engine.records) | add), ($small | map(.engine.bytes) | add)] | row),
      (["**Total**",
        ($kinds | map(.harness.records) | add), ($kinds | map(.harness.bytes) | add),
        ($kinds | map(.engine.records) | add), ($kinds | map(.engine.bytes) | add)] | row)
  ' turn-bytes.jsonl

  cat << 'TEXT'

How many times the log of one turn holds one text, and in which record types.

| Content | Tools | Copies | In |
| --- | --- | --- | --- |
TEXT
  table '
    map(select(.label | startswith("harness") or startswith("engine")))
    | (.[] | ["Reply text", (.shape.toolRunner | tools), (.replyTextHeldBy | copies), (.replyTextHeldBy | holders)] | row),
      (.[] | ["Tool input", (.shape.toolRunner | tools), (.toolInputHeldBy | copies), (.toolInputHeldBy | holders)] | row),
      (.[] | ["Tool result", (.shape.toolRunner | tools), (.toolResultHeldBy | copies), (.toolResultHeldBy | holders)] | row)
  ' turn-bytes.jsonl

  cat << 'TEXT'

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

| Tools | Limits | Hosts | Log MB | Turns | Records | Snapshots | Turns for each | Snapshot MB | Snapshot % | Write ms | Snapshot bytes | WAL bytes | File bytes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
TEXT
  table '
    .[] | [(.toolRunner | tools), (.saveSnapshotAfter.bytes | limits), (.turnsForEachOpen | hosts),
      (.logBytes / 1000000 | fixed(1)), .turns, .records,
      .snapshotWrites, (if .snapshotWrites == 0 then "-" else .turnsForEachSnapshot end),
      (.lastSnapshotBytes / 1000000 | fixed(2)), (.lastSnapshotShareOfLog * 100 | fixed(1)),
      "\(.lastFiveSnapshotsStoreMillis.p50 | fixed(1)) (\(.lastFiveSnapshotsStoreMillis.max | fixed(1)))",
      (.snapshotBytesWritten / .logBytes | fixed(2)), .walBytesForEachLogByte,
      (.databaseFileBytes / .logBytes | fixed(2))] | row
  ' long-thread.jsonl

  cat << 'TEXT'

The same runs: the time of each store call, and the event loop. Each number is from one run, from
the start of the thread to the mark. "p95" is the 95th percentile. The automatic checkpoint of
SQLite was off, because the script counts the WAL bytes. The script made a checkpoint at the end of
a turn when the WAL file had 4 MB or more, which is the size at which the automatic one starts. So
a checkpoint here is larger than an automatic one, and no `append` here includes a checkpoint. The
second file has the automatic checkpoint. The last column gives a block the cause of the store call
that it overlaps.

| Tools | Limits | Hosts | Log MB | Appends | Append ms: median | p95 | largest | Checkpoints | Checkpoint ms: median | largest | Blocked more than 50 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
TEXT
  table '
    .[] | [(.toolRunner | tools), (.saveSnapshotAfter.bytes | limits), (.turnsForEachOpen | hosts),
      (.logBytes / 1000000 | fixed(1)),
      .appendMillis.count, .appendMillis.p50, .appendMillis.p95, .appendMillis.max,
      .checkpointMillis.count, .checkpointMillis.p50, .checkpointMillis.max,
      (.stallsOver20MillisByCause | to_entries | map(select(.value.over50 > 0))
        | if length == 0 then "none" else (map("\(.key): \(.value.over50), largest \(.value.max | fixed(0)) ms") | join("; ")) end)] | row
  ' long-thread.jsonl

  cat << 'TEXT'

## 3. The open of a thread

Each open ran in a new process, on a new copy of the store file. The copy is in the file cache of
the operating system, so no number here includes a read from the drive. "No snapshot": the script
removed the snapshot row first, so the host reads each record. "Tail" is the number of records
after the snapshot. "Heap" is the growth of the JavaScript heap from before the open to after it,
after a garbage collection. About 0.6 MB of it is the host and not the thread.

| Tools | Limits | Log MB | Snapshot MB | Tail | Open ms | Blocked ms | Heap MB | No snapshot: open ms | No snapshot: blocked ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
TEXT
  table '
    map(select(.measure == "open" or .measure == "open-no-snapshot")) | by_store | .[]
    | map(select(.measure == "open")) as $with
    | map(select(.measure == "open-no-snapshot")) as $without
    | (.[0].store | store) as $store
    | [$store.tools, $store.limits, .[0].logMegabytes, $with[0].snapshotMegabytes,
       ($with | map(.read.records) | median),
       ($with | map(.openMillis) | spread(0)), ($with | map(.longestStallMillis) | spread(0)),
       ($with | map(.heapMegabytes) | median | fixed(1)),
       (if ($without | length) == 0 then "-", "-"
        else ($without | map(.openMillis) | spread(0)), ($without | map(.longestStallMillis) | spread(0)) end)] | row
  ' open-round-*.jsonl

  cat << 'TEXT'

## 4. The read of the last 10 turns

"Store read" is one `read` call of the `LogStore` on a new connection. "Feed" is
`host.observe(...).events({ from })` of a new host, from the first record of the turn to the last
event. The time to find that first record is not included. The 1 MB thread has less than 10 turns,
so its rows are a read of the full thread.

| Tools | Log MB | Records | MB read | Store read ms | Feed events | Feed ms | Blocked ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
TEXT
  table '
    map(select(.measure == "read-last-turns")) | by_store | .[]
    | (.[0].store | store) as $store
    | [$store.tools, .[0].logMegabytes, .[0].records, .[0].megabytes, (map(.storeReadMillis) | spread(0)),
       .[0].feedEvents, (map(.feedMillisWithObserve) | spread(0)), (map(.longestStallMillis) | spread(0))] | row
  ' open-round-*.jsonl

  cat << 'TEXT'

## 5. The removal of a conversation

`deleteLog` on the 50 MB thread. `deleteLog` is one transaction. Then two vacuum calls: `PRAGMA
incremental_vacuum(4096)`, which is the call of the Control store, and `PRAGMA incremental_vacuum`
for the other free pages. Then one checkpoint.

| Tools | Runs | File MB | `deleteLog` ms | Blocked ms | File MB after | Free pages | Vacuum of 4,096 pages: ms | Vacuum of the rest: ms | Checkpoint ms | File MB at the end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
TEXT
  table '
    by_store | .[]
    | [(.[0].store | store | .tools), length, .[0].fileMegabytesBefore, (map(.deleteMillis) | spread(0)),
       (map(.longestStallMillis) | spread(0)), .[0].fileMegabytesAfterDelete, .[0].freePagesAfterDelete,
       (map(.vacuumWithPageCount.millis) | spread(0)), (map(.vacuumOfTheRest.millis) | spread(0)),
       (map(.checkpointAfterVacuum.millis) | spread(0)), .[0].fileMegabytesAfterVacuum] | row
  ' delete.jsonl
}

threads_header='| Load | Journal | Sync | Option | Threads | Runs | Appends | Append ms: median | p95 | largest | Append % | Blocked ms: p99 | longest | Blocks |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |'
threads_rows='
  def option:
    [(if .driveFlush == "commit" then "flush at each commit" elif .driveFlush == "checkpoint" then "flush at each checkpoint" else empty end),
     (if .checkpointWorker == "plain" then "checkpoint worker" elif .checkpointWorker == "flush" then "checkpoint worker with flush" else empty end),
     (if .diskLoad then "disk load" else empty end),
     (if .staggerMillis == 0 then "same start" else empty end)]
    | if length == 0 then "-" else join(", ") end;
  def configuration: [.load, .journalMode, .synchronous, option, .threads];
  . as $runs
  | reduce ($runs[] | configuration) as $key ([]; if any(.[]; . == $key) then . else . + [$key] end)
  | .[] as $key
  | ($runs | map(select(configuration == $key))) as $group
  | $key + [
      ($group | length), ($group | map(.appends) | median | fixed(0)),
      ($group | map(.appendMillis.p50) | spread(2)), ($group | map(.appendMillis.p95) | spread(2)),
      ($group | map(.appendMillis.max) | spread(0)),
      ($group | map(.appendShareOfWall * 100) | median | fixed(0)),
      ($group | map(.eventLoop.delayP99) | spread(1)), ($group | map(.eventLoop.delayMax) | spread(0)),
      ($group | map(.eventLoop.stallsOver50) | add) as $blocks
      | if $blocks == 0 then "none"
        else "\($blocks), in \($group | map(select(.eventLoop.stallsOver50 > 0)) | length) of \($group | length) runs" end]
  | row'

many_threads() {
  cat << TEXT
# The numbers of the Thread store measurement: many threads

[The result note](./thread-store-measurements.md) has the answer and the decisions.
[The first file](./thread-store-measurements-one-thread.md) has the terms, and the numbers of one
thread. Each number here ran.

## 1. Threads that stream at the same time

One host and one store file. Each thread has one reader of its feed. Thread _n_ starts 13 ms
times _n_ after the first one.

- **Load.** "stream": one reply of 2,000 text deltas, 1 ms apart, so a run is about 3 seconds.
  "agent": three turns of 30 tool calls with no wait, about 0.8 MB for each thread.
- **Journal, Sync.** \`journal_mode\` and \`synchronous\`.
- **Option.** "flush": SQLite asks the drive to write its cache (\`F_FULLFSYNC\`), at each commit
  (\`PRAGMA fullfsync\`) or only at each checkpoint (\`PRAGMA checkpoint_fullfsync\`). "checkpoint
  worker": a worker thread with its own connection makes a passive checkpoint each 250 ms, and the
  connection of the store makes none. "same start": each thread starts in the same millisecond.
- **Appends** is the number of \`append\` calls of one run. **Append %** is the part of the run
  time that the \`append\` calls took.
- **Blocks** is the number of times that the event loop was blocked for more than 50 ms.

$threads_header
TEXT
  table "$threads_rows" eight-threads-round-*.jsonl

  cat << TEXT

The same, while a worker thread writes files to the folder of the store: 16 MB with an \`fsync\`,
then 200 small files, again and again. The first row is the control of the same rounds.

$threads_header
TEXT
  table "$threads_rows" eight-threads-disk-load-round-*.jsonl

  cat << 'TEXT'

The checkpoint worker of the rows above.

| Option | Checkpoint in the worker, ms: median | largest | WAL file at the end, MB |
| --- | --- | --- | --- |
TEXT
  table '
    map(select(.checkpointWorker != "none"))
    | group_by([.diskLoad, .checkpointWorker]) | .[]
    | [(if .[0].checkpointWorker == "flush" then "checkpoint worker with flush" else "checkpoint worker" end)
         + (if .[0].diskLoad then ", disk load" else "" end),
       (map(.checkpointWorkerMillis.p50) | spread(1)), (map(.checkpointWorkerMillis.max) | spread(0)),
       (map(.walMegabytes) | spread(1))] | row
  ' eight-threads-round-*.jsonl eight-threads-disk-load-round-*.jsonl

  cat << 'TEXT'

## 2. The rebuild of the derived tables

A store file of 1 GB: copies of the 10 MB thread. One replay reads each record in pages. It writes
one row for each turn, one summary for each thread, and an FTS5 index with the trigram tokenizer of
the user messages and the reply texts. Each page is one transaction, and the event loop turns
after each page. The same process made the store file some seconds before, so the file is in the
file cache of the operating system.

| Search | Page rows | Store MB | Threads | Records | Log MB | Indexed text MB | Seconds | Log MB for each second | Blocked ms | Derived MB |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
TEXT
  table '
    .[] | [(if .search then "yes" else "no" end), .pageRows, .storeMegabytes, .threads, .records, .logMegabytes,
      .searchMegabytes, .seconds, .logMegabytesForEachSecond, (.longestStallMillis | fixed(0)),
      .derivedMegabytes] | row
  ' rebuild.jsonl
}

one_thread > "$one_thread_file"
many_threads > "$many_threads_file"
"$root/node_modules/.bin/oxfmt" "$one_thread_file" "$many_threads_file"
wc -c "$one_thread_file" "$many_threads_file"
