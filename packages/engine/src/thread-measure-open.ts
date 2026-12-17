import { copyFileSync, rmSync } from "node:fs";

import { logIdOf } from "@tanstack/ai-harness";

import { agentHarness } from "./thread-measure-adapter";
import { hostOn, megabyte, positionals, report } from "./thread-measure-host";
import { eventLoopProbe, recordingStore, round, type StoreCall } from "./thread-measure-recorder";
import { defaultPragmas, openThreadStore } from "./thread-measure-store";

/**
 * Measures one thing on a copy of a store file from `thread-measure-long-thread.ts`, in a new
 * process. Run with `node --expose-gc --import tsx`.
 * Usage: `thread-measure-open.ts <open|open-no-snapshot|read-last-turns|delete> <store file>`
 */
const [mode = "open", markPath = ""] = positionals();
const threadId = "thread-1";
const logId = logIdOf({ logId: threadId });
const lastTurns = 10;
/** The page count of one vacuum call of the Control store (`control-store.ts`). */
const vacuumPages = 4096;
const scratchPath = `${markPath}.${mode}.scratch`;
const pragmas = defaultPragmas;

for (const suffix of ["", "-wal", "-shm"]) rmSync(`${scratchPath}${suffix}`, { force: true });
copyFileSync(markPath, scratchPath);
const store = await openThreadStore(scratchPath, pragmas);
const { store: log, calls } = recordingStore(store.log);
const harness = agentHarness();

const memory = () => {
  globalThis.gc?.();
  const { heapUsed, external, rss } = process.memoryUsage();
  return { heapUsed, external, rss };
};
const megabytes = (bytes: number) => round(bytes / megabyte);
const callsOf = (method: StoreCall["method"]) => {
  const matching = calls.filter((call) => call.method === method);
  return {
    calls: matching.length,
    records: matching.reduce((total, call) => total + call.records, 0),
    millis: round(matching.reduce((total, call) => total + call.millis, 0)),
  };
};
const scalar = async (statement: string) => {
  const [row] = await store.query<{ value: number }>(statement);
  return row?.value ?? 0;
};
// The caller reads the size after its measurement: this scan puts the records in the page cache.
const logBytes = () =>
  scalar(
    `SELECT SUM(LENGTH(CAST(record AS BLOB))) AS value FROM thread_log_records WHERE log_id = '${logId}'`,
  );
const base = { measure: mode, store: markPath.split("/").at(-1) };

async function measureOpen() {
  if (mode === "open-no-snapshot") {
    await store.query("DELETE FROM thread_log_snapshots;");
    await store.query("PRAGMA wal_checkpoint(TRUNCATE);");
  }
  const snapshotBytes = await scalar(
    "SELECT COALESCE(SUM(octet_length(snapshot)), 0) AS value FROM thread_log_snapshots",
  );
  const host = hostOn(store, log);
  const before = memory();
  const probe = eventLoopProbe();
  const started = performance.now();
  const session = await host.open(harness, { threadId });
  const messages = (await session.transcript()).length;
  const openMillis = performance.now() - started;
  const eventLoop = probe.stop();
  const after = memory();
  report({
    ...base,
    logMegabytes: megabytes(await logBytes()),
    snapshotMegabytes: megabytes(snapshotBytes),
    openMillis: round(openMillis),
    longestStallMillis: eventLoop.summary.delayMax,
    getSnapshot: callsOf("getSnapshot"),
    read: callsOf("read"),
    messages,
    heapMegabytes: megabytes(after.heapUsed - before.heapUsed),
    externalMegabytes: megabytes(after.external - before.external),
    rssMegabytes: megabytes(after.rss - before.rss),
  });
  await session.close();
  await host.close();
}

async function measureLastTurns() {
  const firstInput = await scalar(`
    SELECT seq AS value FROM thread_log_records
    WHERE log_id = '${logId}' AND json_extract(record, '$.type') = 'harness.input'
    ORDER BY seq DESC LIMIT 1 OFFSET ${lastTurns - 1}`);
  const after = Math.max(0, firstInput - 1);
  const lastEvent = await scalar(`
    SELECT MAX(seq) AS value FROM thread_log_records
    WHERE log_id = '${logId}' AND json_extract(record, '$.type') = 'harness.event'`);
  const logMegabytes = megabytes(await logBytes());
  await store.close();
  const cold = await openThreadStore(scratchPath, pragmas);
  const readStarted = performance.now();
  const entries = await cold.log.read({ logId, after });
  const readMillis = performance.now() - readStarted;
  const bytes = entries.reduce((total, entry) => total + JSON.stringify(entry.record).length, 0);

  const host = hostOn(cold);
  const probe = eventLoopProbe();
  const feedStarted = performance.now();
  const view = await host.observe(harness, { threadId });
  const observeMillis = performance.now() - feedStarted;
  const stop = new AbortController();
  const events = { count: 0 };
  for await (const entry of view.events({ from: String(after), signal: stop.signal })) {
    events.count += 1;
    if (Number(entry.cursor) >= lastEvent) break;
  }
  stop.abort();
  const feedMillis = performance.now() - feedStarted;
  report({
    ...base,
    logMegabytes,
    turns: lastTurns,
    records: entries.length,
    megabytes: megabytes(bytes),
    storeReadMillis: round(readMillis),
    feedEvents: events.count,
    feedObserveMillis: round(observeMillis),
    feedMillisWithObserve: round(feedMillis),
    longestStallMillis: probe.stop().summary.delayMax,
  });
  await host.close();
  await cold.close();
}

async function measureDelete() {
  const logMegabytes = megabytes(await logBytes());
  await store.query("PRAGMA wal_checkpoint(TRUNCATE);");
  const before = store.fileBytes().database;
  const timed = async (run: () => Promise<unknown>) => {
    const probe = eventLoopProbe();
    const started = performance.now();
    await run();
    return { millis: round(performance.now() - started), blockedMillis: probe.stop().summary.delayMax };
  };
  const deleted = await timed(() => log.deleteLog({ logId }));
  const walAfterDelete = store.fileBytes().wal;
  await store.query("PRAGMA wal_checkpoint(TRUNCATE);");
  const afterDelete = store.fileBytes().database;
  const freePages = await scalar("SELECT freelist_count AS value FROM pragma_freelist_count");
  const vacuumWithPageCount = await timed(() => store.query(`PRAGMA incremental_vacuum(${vacuumPages});`));
  const vacuumOfTheRest = await timed(() => store.query("PRAGMA incremental_vacuum;"));
  const checkpointAfterVacuum = await timed(() => store.query("PRAGMA wal_checkpoint(TRUNCATE);"));
  report({
    ...base,
    logMegabytes,
    deleteMillis: deleted.millis,
    longestStallMillis: deleted.blockedMillis,
    fileMegabytesBefore: megabytes(before),
    walMegabytesAfterDelete: megabytes(walAfterDelete),
    fileMegabytesAfterDelete: megabytes(afterDelete),
    freePagesAfterDelete: freePages,
    vacuumPages,
    vacuumWithPageCount,
    vacuumOfTheRest,
    checkpointAfterVacuum,
    fileMegabytesAfterVacuum: megabytes(store.fileBytes().database),
  });
  await store.close();
}

if (mode === "read-last-turns") await measureLastTurns();
else if (mode === "delete") await measureDelete();
else {
  await measureOpen();
  await store.close();
}
for (const suffix of ["", "-wal", "-shm"]) rmSync(`${scratchPath}${suffix}`, { force: true });
process.exit(0);
