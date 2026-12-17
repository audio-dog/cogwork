import { copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { setImmediate as nextTurnOfEventLoop } from "node:timers/promises";

import { agentHarness, agentTurnShape, type TurnShape } from "./thread-measure-adapter";
import { hostOn, megabyte, option, report, workFolder } from "./thread-measure-host";
import {
  eventLoopProbe,
  type Interval,
  intervalOf,
  recordingStore,
  round,
  type Stall,
  stallsByCause,
  type StoreCall,
  summarize,
} from "./thread-measure-recorder";
import { openThreadStore } from "./thread-measure-store";

/**
 * Builds one thread through the real host with the default limits of the package, and writes a copy
 * of the store file at each mark. Usage:
 * `thread-measure-long-thread.ts <harness|engine> <mark MB>... [--snapshot-bytes=N] [--snapshot-ms=N] [--turns-for-each-open=N]`
 * The first two options replace the default of `log.saveSnapshotAfter`. With the third one, a new
 * host opens the thread after each _N_ turns, as after an idle close. Without it, one host builds
 * the thread to a mark.
 */
const snapshotBytes = option("snapshot-bytes");
const snapshotMillis = option("snapshot-ms");
const turnsOption = option("turns-for-each-open");
const turnsForEachOpen = turnsOption === undefined ? Number.POSITIVE_INFINITY : Number(turnsOption);
const saveSnapshotAfter = {
  ...(snapshotBytes === undefined ? {} : { bytes: Number(snapshotBytes) }),
  ...(snapshotMillis === undefined ? {} : { ms: Number(snapshotMillis) }),
};
const label = [
  snapshotBytes === undefined ? "" : `-snapshot-${snapshotBytes}`,
  turnsOption === undefined ? "" : `-open-${turnsOption}`,
].join("");
const toolRunner = process.argv[2] === "engine" ? "engine" : "harness";
const marks = process.argv
  .slice(3)
  .filter((argument) => !argument.startsWith("--"))
  .map(Number);
const shape: TurnShape = { ...agentTurnShape, toolRunner };
const folder = workFolder();
const storePath = join(folder, `build-${toolRunner}${label}.db`);
const threadId = "thread-1";
/** The automatic checkpoint of SQLite starts at 1,000 pages of 4,096 bytes. */
const checkpointAfterWalBytes = 1000 * 4096;

for (const suffix of ["", "-wal", "-shm"]) rmSync(`${storePath}${suffix}`, { force: true });
const store = await openThreadStore(storePath);
const { store: log, calls } = recordingStore(store.log);
const harness = agentHarness(shape);
const progress = { turns: 0, walBytes: 0 };
const checkpoints: Array<Interval> = [];
const stalls: Array<Stall> = [];

/**
 * The automatic checkpoint is off, so the WAL file has each frame since the last checkpoint, and
 * its size is the bytes that SQLite wrote to it. A checkpoint then writes each changed page one more
 * time to the database file. SQLite does not report that count; the size of the database file is
 * its lower limit. The checkpoint here runs at the end of a turn, when the WAL file has the size at
 * which the automatic one starts, or more. The automatic one is passive and runs in a commit; this
 * one empties the WAL file. `thread-measure-eight-threads.ts` runs the automatic one.
 */
await store.query("PRAGMA wal_autocheckpoint=0;");
async function checkpoint() {
  progress.walBytes += store.fileBytes().wal;
  const startedAt = performance.now();
  await store.query("PRAGMA wal_checkpoint(TRUNCATE);");
  checkpoints.push({ cause: "checkpoint", startedAt, endedAt: performance.now() });
}

const bytesOf = (method: StoreCall["method"]) =>
  calls.filter((call) => call.method === method).reduce((total, call) => total + call.bytes, 0);

async function sizeNewSnapshot() {
  const last = calls.findLast((call) => call.method === "putSnapshot");
  if (last === undefined || last.bytes > 0) return;
  const [row] = await store.query<{ bytes: number }>(
    "SELECT octet_length(snapshot) AS bytes FROM thread_log_snapshots",
  );
  last.bytes = row?.bytes ?? 0;
}

// The timer of the event loop probe runs between two turns of the event loop. Without them, the
// snapshot write of a turn and the checkpoint after it are one stall, and it gets one cause.
async function letTheProbeSample() {
  await nextTurnOfEventLoop();
  await nextTurnOfEventLoop();
}

async function runTurns(markBytes: number) {
  const host = hostOn(store, log, { log: { saveSnapshotAfter } });
  const session = await host.open(harness, { threadId });
  for (let turn = 0; turn < turnsForEachOpen && bytesOf("append") < markBytes; turn += 1) {
    progress.turns += 1;
    await session.send(`Turn ${progress.turns}: change the module and run the tests. `.repeat(6));
    await session.whenIdle();
    await sizeNewSnapshot();
    await letTheProbeSample();
    if (store.fileBytes().wal >= checkpointAfterWalBytes) await checkpoint();
    await letTheProbeSample();
  }
  await session.close();
  await host.close();
}

async function buildTo(markBytes: number) {
  const probe = eventLoopProbe();
  while (bytesOf("append") < markBytes) await runTurns(markBytes);
  const eventLoop = probe.stop();
  stalls.push(...eventLoop.stalls);
  await checkpoint();
  return eventLoop.summary;
}

for (const mark of marks) {
  const eventLoop = await buildTo(mark * megabyte);
  const appends = calls.filter((call) => call.method === "append");
  const snapshots = calls.filter((call) => call.method === "putSnapshot");
  const appendBytes = bytesOf("append");
  const snapshotBytesWritten = bytesOf("putSnapshot");
  const lastSnapshot = snapshots.at(-1);
  const markPath = join(folder, `thread-${toolRunner}${label}-${mark}mb.db`);
  copyFileSync(storePath, markPath);
  report({
    measure: "long-thread",
    toolRunner,
    saveSnapshotAfter,
    turnsForEachOpen: turnsOption === undefined ? "all" : turnsForEachOpen,
    markMegabytes: mark,
    store: markPath.split("/").at(-1),
    turns: progress.turns,
    records: appends.reduce((total, call) => total + call.records, 0),
    logBytes: appendBytes,
    logBytesForEachTurn: Math.round(appendBytes / progress.turns),
    snapshotWrites: snapshots.length,
    turnsForEachSnapshot: round(progress.turns / Math.max(1, snapshots.length)),
    lastSnapshotBytes: lastSnapshot?.bytes ?? 0,
    lastSnapshotShareOfLog: round((lastSnapshot?.bytes ?? 0) / appendBytes, 4),
    lastSnapshotStoreMillis: round(lastSnapshot?.millis ?? 0),
    lastFiveSnapshotsStoreMillis: summarize(snapshots.slice(-5).map((call) => call.millis)),
    snapshotBytesWritten,
    logicalBytesForEachLogByte: round((appendBytes + snapshotBytesWritten) / appendBytes),
    walBytesWritten: progress.walBytes,
    walBytesForEachLogByte: round(progress.walBytes / appendBytes),
    databaseFileBytes: store.fileBytes().database,
    appendMillis: summarize(appends.map((call) => call.millis)),
    checkpointMillis: summarize(checkpoints.map((each) => each.endedAt - each.startedAt)),
    eventLoopSinceLastMark: eventLoop,
    stallsOver20MillisByCause: stallsByCause(stalls, [
      ...checkpoints,
      ...snapshots.map((call) => intervalOf("snapshot", call)),
    ]),
  });
}
await store.close();
process.exit(0);
