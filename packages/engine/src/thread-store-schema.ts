// PROTOTYPE of wayfinder tickets #1522 and #1728: the tables of the Thread store. The build puts
// them in `threads.db` (ADR 0056). In this prototype the boot converges them into the Control store.

import { desc, sql } from "drizzle-orm";
import { check, index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const threadLogOwners = sqliteTable(
  "thread_log_owners",
  {
    logId: text("log_id").primaryKey(),
    epoch: integer("epoch").notNull().default(0),
    head: integer("head").notNull().default(0),
    firstSeq: integer("first_seq").notNull().default(1),
    harness: text("harness"),
    ownerId: text("owner_id"),
    expiresAt: integer("expires_at"),
    released: integer("released", { mode: "boolean" }).notNull().default(false),
    deleted: integer("deleted", { mode: "boolean" }).notNull().default(false),
    affinity: text("affinity"),
    wakeAt: integer("wake_at"),
  },
  (table) => [check("thread_log_owners_positions", sql`${table.head} >= ${table.firstSeq} - 1`)],
);
export const threadLogRecords = sqliteTable(
  "thread_log_records",
  {
    logId: text("log_id").notNull(),
    seq: integer("seq").notNull(),
    record: text("record").notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.logId, table.seq] }),
    check("thread_log_records_json", sql`json_valid(${table.record})`),
  ],
);
export const threadLogOffers = sqliteTable(
  "thread_log_offers",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    logId: text("log_id").notNull(),
    inputId: text("input_id").notNull(),
    harness: text("harness").notNull(),
    record: text("record").notNull(),
    offeredAt: integer("offered_at").notNull(),
    consumed: integer("consumed", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [uniqueIndex("thread_log_offers_input").on(table.logId, table.inputId)],
);
export const threadLogSnapshots = sqliteTable("thread_log_snapshots", {
  logId: text("log_id").primaryKey(),
  seq: integer("seq").notNull(),
  snapshot: text("snapshot").notNull(),
});
export const threadLogHosts = sqliteTable("thread_log_hosts", {
  hostId: text("host_id").primaryKey(),
  expiresAt: integer("expires_at").notNull(),
});
export const threadTurns = sqliteTable(
  "thread_turns",
  {
    logId: text("log_id").notNull(),
    turnId: text("turn_id").notNull(),
    operationId: text("operation_id").notNull(),
    operations: integer("operations").notNull().default(1),
    inputId: text("input_id").notNull(),
    firstSeq: integer("first_seq").notNull(),
    lastSeq: integer("last_seq"),
    startedAt: integer("started_at"),
    endedAt: integer("ended_at"),
    status: text("status").notNull(),
    model: text("model"),
    promptTokens: integer("prompt_tokens").notNull().default(0),
    completionTokens: integer("completion_tokens").notNull().default(0),
    totalTokens: integer("total_tokens").notNull().default(0),
  },
  (table) => [
    primaryKey({ columns: [table.logId, table.turnId] }),
    index("thread_turns_first").on(table.logId, table.firstSeq),
    index("thread_turns_operation").on(table.logId, table.operationId),
  ],
);
export const threadInputs = sqliteTable(
  "thread_inputs",
  {
    logId: text("log_id").notNull(),
    inputId: text("input_id").notNull(),
    acceptedSeq: integer("accepted_seq").notNull(),
    takenSeq: integer("taken_seq"),
  },
  (table) => [primaryKey({ columns: [table.logId, table.inputId] })],
);
export const threadIndex = sqliteTable(
  "thread_index",
  {
    revision: integer("revision").primaryKey({ autoIncrement: true }),
    tenantId: text("tenant_id").notNull(),
    threadId: text("thread_id").notNull(),
    updatedAt: integer("updated_at").notNull(),
    entry: text("entry").notNull(),
  },
  (table) => [
    uniqueIndex("thread_index_thread").on(table.tenantId, table.threadId),
    index("thread_index_newest").on(table.tenantId, desc(table.updatedAt), table.threadId),
    check("thread_index_json", sql`json_valid(${table.entry})`),
  ],
);
