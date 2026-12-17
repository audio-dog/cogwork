import { copyFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { setImmediate as nextTurnOfEventLoop } from "node:timers/promises";

import { megabyte, option, report, workFolder } from "./thread-measure-host";
import { eventLoopProbe, round } from "./thread-measure-recorder";

/**
 * Makes a store of the given size from copies of one thread, then makes the derived tables again by
 * a replay of each log. The projector is a minimal form of the one in ADR 0056: a row for each turn,
 * a summary for each thread, and a full-text index of the messages.
 * Usage: `thread-measure-rebuild.ts <store file> <target MB> [search|no-search] [--page-rows=N]`
 */
const [sourcePath = "", targetMegabytes = "1000", search = "search"] = process.argv
  .slice(2)
  .filter((argument) => !argument.startsWith("--"));
const storePath = join(workFolder(), "rebuild.db");
const pageRows = Number(option("page-rows") ?? 500);
const withSearch = search === "search";

for (const suffix of ["", "-wal", "-shm"]) rmSync(`${storePath}${suffix}`, { force: true });
copyFileSync(sourcePath, storePath);
const database = new DatabaseSync(storePath);
database.exec("PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA checkpoint_fullfsync=ON;");

const [source] = database.prepare("SELECT log_id FROM thread_log_owners LIMIT 1").all();
const sourceLog = String(source?.log_id);
const copy = database.prepare(`
  INSERT INTO thread_log_records (log_id, seq, record)
  SELECT ?, seq, record FROM thread_log_records WHERE log_id = ?`);
const own = database.prepare(`
  INSERT INTO thread_log_owners (log_id, head)
  SELECT ?, head FROM thread_log_owners WHERE log_id = ?`);
const copies = { count: 0 };
while (statSync(storePath).size < Number(targetMegabytes) * megabyte) {
  copies.count += 1;
  const logId = `:thread-copy-${copies.count}`;
  copy.run(logId, sourceLog);
  own.run(logId, sourceLog);
  database.exec("PRAGMA wal_checkpoint(TRUNCATE);");
}

database.exec(`
  CREATE TABLE thread_turns (
    log_id TEXT NOT NULL, turn_id TEXT NOT NULL, first_seq INTEGER NOT NULL, last_seq INTEGER NOT NULL,
    started_at INTEGER, ended_at INTEGER, status TEXT, model TEXT, prompt_tokens INTEGER,
    completion_tokens INTEGER, PRIMARY KEY (log_id, turn_id));
  CREATE TABLE thread_summaries (
    log_id TEXT PRIMARY KEY, turns INTEGER NOT NULL, last_seq INTEGER NOT NULL, updated_at INTEGER);`);
if (withSearch) {
  database.exec(`
    CREATE VIRTUAL TABLE thread_search USING fts5(
      log_id UNINDEXED, seq UNINDEXED, body, tokenize = 'trigram remove_diacritics 1');`);
}

interface Turn {
  firstSeq: number;
  lastSeq: number;
  startedAt?: number;
  endedAt?: number;
  status?: string;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
}

interface LogEvent {
  readonly type: string;
  readonly name?: string;
  readonly timestamp?: number;
  readonly messageId?: string;
  readonly delta?: string;
  readonly value?: {
    readonly message?: unknown;
    readonly status?: string;
    readonly model?: string;
    readonly usage?: { readonly promptTokens?: number; readonly completionTokens?: number };
  };
}

interface LogRecord {
  readonly type: string;
  readonly operationId?: string;
  readonly event?: LogEvent;
}

const page = database.prepare(
  "SELECT seq, record FROM thread_log_records WHERE log_id = ? AND seq > ? ORDER BY seq LIMIT ?",
);
const insertTurn = database.prepare("INSERT INTO thread_turns VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
const insertSummary = database.prepare("INSERT INTO thread_summaries VALUES (?, ?, ?, ?)");
const insertSearch = withSearch
  ? database.prepare("INSERT INTO thread_search (log_id, seq, body) VALUES (?, ?, ?)")
  : undefined;
const totals = { records: 0, bytes: 0, turns: 0, searchRows: 0, searchBytes: 0 };

const customFolds: Record<string, (turn: Turn, event: LogEvent) => void> = {
  "harness.operation.finished": (turn, event) => {
    turn.status = event.value?.status;
  },
  "harness.usage": (turn, event) => {
    turn.model = event.value?.model;
    turn.promptTokens = event.value?.usage?.promptTokens;
    turn.completionTokens = event.value?.usage?.completionTokens;
  },
};

function foldEvent(turn: Turn, event: LogEvent) {
  if (event.type === "RUN_STARTED") turn.startedAt ??= event.timestamp;
  if (event.type === "RUN_FINISHED") turn.endedAt = event.timestamp;
  if (event.type === "CUSTOM") customFolds[event.name ?? ""]?.(turn, event);
}

async function replay(logId: string) {
  const turns = new Map<string, Turn>();
  const texts = new Map<string, string>();
  const position = { seq: 0 };
  const index = (seq: number, body: string) => {
    if (insertSearch === undefined) return;
    insertSearch.run(logId, seq, body);
    totals.searchRows += 1;
    totals.searchBytes += body.length;
  };
  for (;;) {
    const rows = page.all(logId, position.seq, pageRows);
    if (rows.length === 0) break;
    database.exec("BEGIN");
    for (const row of rows) {
      const seq = Number(row.seq);
      const text = String(row.record);
      const record: LogRecord = JSON.parse(text);
      position.seq = seq;
      totals.records += 1;
      totals.bytes += text.length;
      const { event, operationId } = record;
      if (record.type !== "harness.event" || event === undefined || operationId === undefined) continue;
      if (event.type === "CUSTOM" && event.name === "harness.input.accepted") {
        index(seq, String(event.value?.message ?? ""));
      }
      if (operationId === "session") continue;
      const turn = turns.get(operationId) ?? { firstSeq: seq, lastSeq: seq };
      turns.set(operationId, turn);
      turn.lastSeq = seq;
      foldEvent(turn, event);
      if (event.type === "TEXT_MESSAGE_CONTENT" && event.messageId !== undefined) {
        texts.set(event.messageId, (texts.get(event.messageId) ?? "") + (event.delta ?? ""));
      }
      if (event.type === "TEXT_MESSAGE_END" && event.messageId !== undefined) {
        index(seq, texts.get(event.messageId) ?? "");
        texts.delete(event.messageId);
      }
    }
    database.exec("COMMIT");
    await nextTurnOfEventLoop();
  }
  database.exec("BEGIN");
  for (const [turnId, turn] of turns) {
    insertTurn.run(
      logId,
      turnId,
      turn.firstSeq,
      turn.lastSeq,
      turn.startedAt ?? null,
      turn.endedAt ?? null,
      turn.status ?? null,
      turn.model ?? null,
      turn.promptTokens ?? null,
      turn.completionTokens ?? null,
    );
  }
  insertSummary.run(logId, turns.size, position.seq, [...turns.values()].at(-1)?.endedAt ?? null);
  database.exec("COMMIT");
  totals.turns += turns.size;
}

const logs = database.prepare("SELECT log_id FROM thread_log_owners ORDER BY log_id").all();
const fileBytesBefore = statSync(storePath).size;
const probe = eventLoopProbe();
const started = performance.now();
for (const { log_id: logId } of logs) await replay(String(logId));
database.exec("PRAGMA wal_checkpoint(TRUNCATE);");
const seconds = (performance.now() - started) / 1000;
const eventLoop = probe.stop();
report({
  measure: "rebuild",
  source: sourcePath.split("/").at(-1),
  search: withSearch,
  storeMegabytes: round(fileBytesBefore / megabyte),
  threads: logs.length,
  records: totals.records,
  logMegabytes: round(totals.bytes / megabyte),
  turnRows: totals.turns,
  searchRows: totals.searchRows,
  searchMegabytes: round(totals.searchBytes / megabyte),
  seconds: round(seconds),
  logMegabytesForEachSecond: round(totals.bytes / megabyte / seconds),
  pageRows,
  longestStallMillis: eventLoop.summary.delayMax,
  stallsOver50: eventLoop.summary.stallsOver50,
  derivedMegabytes: round((statSync(storePath).size - fileBytesBefore) / megabyte),
});
database.close();
for (const suffix of ["", "-wal", "-shm"]) rmSync(`${storePath}${suffix}`, { force: true });
process.exit(0);
