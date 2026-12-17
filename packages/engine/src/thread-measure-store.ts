import { statSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

import * as SqliteClient from "@effect/sql-sqlite-node/SqliteClient";
import type { LogStore, SessionIndexStore } from "@tanstack/ai-persistence";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as ManagedRuntime from "effect/ManagedRuntime";
import * as SqlClient from "effect/sql/SqlClient";

import * as ThreadIndexStore from "./thread-index-store";
import * as ThreadLogStore from "./thread-log-store";

export interface ThreadStorePragmas {
  readonly journalMode: "wal" | "delete";
  readonly synchronous: "normal" | "full";
  readonly autoVacuum: "none" | "incremental";
  /**
   * When SQLite asks the drive to write its cache (`F_FULLFSYNC`). On macOS a plain `fsync` does not
   * do that. `commit` is `PRAGMA fullfsync`, `checkpoint` is `PRAGMA checkpoint_fullfsync`.
   */
  readonly driveFlush?: "none" | "checkpoint" | "commit";
}

const driveFlushPragmas = {
  none: [],
  checkpoint: ["PRAGMA checkpoint_fullfsync=ON;"],
  commit: ["PRAGMA fullfsync=ON;", "PRAGMA checkpoint_fullfsync=ON;"],
};

/** The pragmas that the result note decides (TM-03 to TM-05). */
export const defaultPragmas: ThreadStorePragmas = {
  journalMode: "wal",
  synchronous: "normal",
  autoVacuum: "incremental",
  driveFlush: "checkpoint",
};

const tables = [
  `CREATE TABLE IF NOT EXISTS thread_log_owners (
    log_id TEXT PRIMARY KEY, epoch INTEGER NOT NULL DEFAULT 0, head INTEGER NOT NULL DEFAULT 0,
    first_seq INTEGER NOT NULL DEFAULT 1, harness TEXT, owner_id TEXT, expires_at INTEGER,
    released INTEGER NOT NULL DEFAULT 0, deleted INTEGER NOT NULL DEFAULT 0, affinity TEXT, wake_at INTEGER,
    CONSTRAINT thread_log_owners_positions CHECK (head >= first_seq - 1))`,
  `CREATE TABLE IF NOT EXISTS thread_log_records (
    log_id TEXT NOT NULL, seq INTEGER NOT NULL, record TEXT NOT NULL,
    PRIMARY KEY (log_id, seq), CONSTRAINT thread_log_records_json CHECK (json_valid(record)))`,
  `CREATE TABLE IF NOT EXISTS thread_log_offers (
    id INTEGER PRIMARY KEY AUTOINCREMENT, log_id TEXT NOT NULL, input_id TEXT NOT NULL, harness TEXT NOT NULL,
    record TEXT NOT NULL, offered_at INTEGER NOT NULL, consumed INTEGER NOT NULL DEFAULT 0)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS thread_log_offers_input ON thread_log_offers (log_id, input_id)`,
  `CREATE TABLE IF NOT EXISTS thread_log_snapshots (
    log_id TEXT PRIMARY KEY, seq INTEGER NOT NULL, snapshot TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS thread_log_hosts (host_id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS thread_index (
    revision INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id TEXT NOT NULL, thread_id TEXT NOT NULL,
    updated_at INTEGER NOT NULL, entry TEXT NOT NULL, CONSTRAINT thread_index_json CHECK (json_valid(entry)))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS thread_index_thread ON thread_index (tenant_id, thread_id)`,
  `CREATE INDEX IF NOT EXISTS thread_index_newest ON thread_index (tenant_id, updated_at DESC, thread_id)`,
];

// SQLite accepts `auto_vacuum` only before the first table, and the Effect client writes the WAL
// header when it opens, so a plain connection sets the mode of a new file first.
function initializeFile(storePath: string, pragmas: ThreadStorePragmas) {
  const database = new DatabaseSync(storePath);
  database.exec(`PRAGMA auto_vacuum=${pragmas.autoVacuum === "incremental" ? "INCREMENTAL" : "NONE"};`);
  database.exec(`PRAGMA journal_mode=${pragmas.journalMode.toUpperCase()};`);
  tables.forEach((statement) => database.exec(statement));
  database.close();
}

const connectionPragmas = (pragmas: ThreadStorePragmas) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* sql.unsafe(`PRAGMA journal_mode=${pragmas.journalMode.toUpperCase()};`);
      yield* sql.unsafe(`PRAGMA synchronous=${pragmas.synchronous.toUpperCase()};`);
      yield* Effect.forEach(driveFlushPragmas[pragmas.driveFlush ?? "none"], (pragma) => sql.unsafe(pragma), {
        concurrency: 1,
        discard: true,
      });
    }),
  );

const threadStoreLayer = (storePath: string, pragmas: ThreadStorePragmas) =>
  Layer.mergeAll(ThreadLogStore.layer, ThreadIndexStore.layer, connectionPragmas(pragmas)).pipe(
    Layer.provide(ThreadLogStore.listenersLayer),
    Layer.provideMerge(
      SqliteClient.layer({ filename: storePath, disableWAL: pragmas.journalMode === "delete" }),
    ),
  );

export interface OpenThreadStore {
  readonly log: LogStore;
  readonly sessions: SessionIndexStore;
  readonly query: <Row extends object = Record<string, unknown>>(
    statement: string,
  ) => Promise<ReadonlyArray<Row>>;
  readonly fileBytes: () => { readonly database: number; readonly wal: number };
  readonly close: () => Promise<void>;
}

const sizeOf = (path: string) => statSync(path, { throwIfNoEntry: false })?.size ?? 0;

export async function openThreadStore(
  storePath: string,
  pragmas: ThreadStorePragmas = defaultPragmas,
): Promise<OpenThreadStore> {
  initializeFile(storePath, pragmas);
  const runtime = ManagedRuntime.make(threadStoreLayer(storePath, pragmas));
  const services = await runtime.runPromise(
    Effect.all({
      log: ThreadLogStore.ThreadLogStore,
      sessions: ThreadIndexStore.ThreadIndexStore,
      sql: SqlClient.SqlClient,
    }),
  );
  return {
    log: services.log,
    sessions: services.sessions,
    query: <Row extends object>(statement: string) => runtime.runPromise(services.sql.unsafe<Row>(statement)),
    fileBytes: () => ({ database: sizeOf(storePath), wal: sizeOf(`${storePath}-wal`) }),
    close: () => runtime.dispose(),
  };
}
