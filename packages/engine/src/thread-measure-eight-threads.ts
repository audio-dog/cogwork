import { rmSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { Worker } from "node:worker_threads";

import { agentHarness, streamingHarness } from "./thread-measure-adapter";
import { hostOn, megabyte, option, positionals, report, workFolder } from "./thread-measure-host";
import { eventLoopProbe, recordingStore, round, summarize } from "./thread-measure-recorder";
import { type OpenThreadStore, openThreadStore, type ThreadStorePragmas } from "./thread-measure-store";

/**
 * Threads that stream at the same time on one host and one store, with one reader of the feed for
 * each thread. Usage:
 * `thread-measure-eight-threads.ts <wal|delete> <normal|full> [threads] [stream|agent] [repeats] [stagger ms]`
 * `stream`: one reply of 2,000 text deltas, 1 ms apart. `agent`: three turns of 30 tool calls.
 * With no stagger, each thread starts in the same millisecond, so the 100 ms write timers of the
 * host fire together: the worst case. With a stagger, thread _n_ starts _n_ times that wait later.
 */
const [
  journal = "wal",
  synchronous = "full",
  threadCount = "8",
  load = "stream",
  repeats = "3",
  staggerMillis = "0",
] = positionals();
const driveFlush = option("drive-flush");
const pragmas: ThreadStorePragmas = {
  journalMode: journal === "delete" ? "delete" : "wal",
  synchronous: synchronous === "normal" ? "normal" : "full",
  autoVacuum: "incremental",
  driveFlush: driveFlush === "commit" || driveFlush === "checkpoint" ? driveFlush : "none",
};
const deltas = 2000;
const agentTurns = 3;
const storePath = join(workFolder(), `eight-${pragmas.journalMode}-${pragmas.synchronous}.db`);

/**
 * `--checkpoint-worker=<plain|flush>`: the connection of the store makes no checkpoint. A worker
 * thread with its own connection makes a passive checkpoint each 250 ms. With `flush`, it also asks
 * the drive to write its cache (`PRAGMA checkpoint_fullfsync`). No record goes to the worker.
 */
const checkpointWorker = option("checkpoint-worker");
const checkpointWorkerSource = `
  const { DatabaseSync } = require("node:sqlite");
  const { parentPort, workerData } = require("node:worker_threads");
  const database = new DatabaseSync(workerData.storePath);
  database.exec("PRAGMA busy_timeout=5000;");
  if (workerData.flush) database.exec("PRAGMA checkpoint_fullfsync=ON;");
  setInterval(() => {
    const started = performance.now();
    database.exec("PRAGMA wal_checkpoint(PASSIVE);");
    parentPort.postMessage(performance.now() - started);
  }, 250);
`;

async function startCheckpointWorker(store: OpenThreadStore) {
  await store.query("PRAGMA wal_autocheckpoint=0;");
  const millis: Array<number> = [];
  const worker = new Worker(checkpointWorkerSource, {
    eval: true,
    workerData: { storePath, flush: checkpointWorker === "flush" },
  });
  worker.on("message", (elapsed: number) => millis.push(elapsed));
  return { worker, millis };
}

/**
 * `--disk-load`: a worker thread writes files to the folder of the store for the time of the run, as
 * the build or the install of an agent does: 16 MB with an `fsync`, then 200 small files, again and
 * again. It shares no lock with the store. It only makes the drive busy.
 */
const hasDiskLoad = process.argv.includes("--disk-load");
const diskLoadSource = `
  const fs = require("node:fs");
  const path = require("node:path");
  const { workerData } = require("node:worker_threads");
  const folder = fs.mkdtempSync(path.join(workerData.folder, "disk-load-"));
  const block = Buffer.alloc(16 * 1024 * 1024, 7);
  for (;;) {
    const file = fs.openSync(path.join(folder, "large"), "w");
    fs.writeSync(file, block);
    fs.fsyncSync(file);
    fs.closeSync(file);
    for (let index = 0; index < 200; index += 1) fs.writeFileSync(path.join(folder, "small-" + index), "x".repeat(4096));
  }
`;

async function run(repeat: number) {
  for (const suffix of ["", "-wal", "-shm", "-journal"]) rmSync(`${storePath}${suffix}`, { force: true });
  const store = await openThreadStore(storePath, pragmas);
  const { store: log, calls } = recordingStore(store.log);
  const checkpointer = checkpointWorker === undefined ? undefined : await startCheckpointWorker(store);
  const diskLoad = hasDiskLoad
    ? new Worker(diskLoadSource, { eval: true, workerData: { folder: workFolder() } })
    : undefined;
  const host = hostOn(store, log);
  const harness = load === "agent" ? agentHarness() : streamingHarness(deltas, 1);
  const threadIds = Array.from({ length: Number(threadCount) }, (_, index) => `thread-${index + 1}`);
  const sessions = await Promise.all(threadIds.map((threadId) => host.open(harness, { threadId })));
  const stop = new AbortController();
  const readers = threadIds.map(async (threadId) => {
    const view = await host.observe(harness, { threadId });
    const read = { events: 0 };
    for await (const _ of view.events({ from: "0", signal: stop.signal })) read.events += 1;
    return read.events;
  });

  const callsBeforeTheRun = calls.length;
  const probe = eventLoopProbe();
  const started = performance.now();
  await Promise.all(
    sessions.map(async (session, index) => {
      await sleep(index * Number(staggerMillis));
      for (let turn = 0; turn < (load === "agent" ? agentTurns : 1); turn += 1) {
        await session.send("Write the reply.");
        await session.whenIdle();
      }
    }),
  );
  const wallMillis = performance.now() - started;
  const eventLoop = probe.stop();
  stop.abort();
  const eventsRead = await Promise.all(readers);
  const callsOfTheRun = calls.slice(callsBeforeTheRun);
  const appends = callsOfTheRun.filter((call) => call.method === "append");
  const appendBytes = appends.reduce((total, call) => total + call.bytes, 0);
  const appendMillis = appends.reduce((total, call) => total + call.millis, 0);
  report({
    measure: "threads-that-stream",
    load,
    ...pragmas,
    threads: threadIds.length,
    diskLoad: hasDiskLoad,
    checkpointWorker: checkpointWorker ?? "none",
    staggerMillis: Number(staggerMillis),
    round: Number(option("round") ?? 1),
    repeat,
    wallMillis: round(wallMillis),
    appends: appends.length,
    records: appends.reduce((total, call) => total + call.records, 0),
    logMegabytes: round(appendBytes / megabyte),
    appendMillis: summarize(appends.map((call) => call.millis)),
    appendShareOfWall: round(appendMillis / wallMillis, 4),
    snapshotWrites: callsOfTheRun.filter((call) => call.method === "putSnapshot").length,
    eventsReadForEachThread: eventsRead[0],
    eventLoop: eventLoop.summary,
    ...(checkpointer === undefined
      ? {}
      : {
          checkpointWorkerMillis: summarize(checkpointer.millis),
          walMegabytes: round(store.fileBytes().wal / megabyte),
        }),
  });
  await checkpointer?.worker.terminate();
  await diskLoad?.terminate();
  await Promise.all(sessions.map((session) => session.close()));
  await host.close();
  await store.close();
}

for (let repeat = 1; repeat <= Number(repeats); repeat += 1) await run(repeat);
process.exit(0);
