import type { SessionIndexEntry, SessionIndexKey, SessionIndexStore } from "@tanstack/ai-persistence";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import { refuse } from "./thread-store-contract";

type ListOptions = NonNullable<Parameters<SessionIndexStore["list"]>[0]>;

export class ThreadIndexStore extends Context.Service<ThreadIndexStore, SessionIndexStore>()(
  "@cogwork/engine/thread-index-store/ThreadIndexStore",
) {}

const Usage = Schema.Struct({
  turns: Schema.Finite,
  promptTokens: Schema.Finite,
  completionTokens: Schema.Finite,
  totalTokens: Schema.Finite,
  cachedTokens: Schema.Finite,
  cacheWriteTokens: Schema.Finite,
  cost: Schema.optional(Schema.Finite),
});
const Member = Schema.Struct({
  userId: Schema.String,
  role: Schema.Literals(["owner", "member", "viewer", "operator"]),
});
const EntryJson = Schema.fromJsonString(
  Schema.StructWithRest(
    Schema.Struct({
      tenantId: Schema.optional(Schema.String),
      threadId: Schema.String,
      members: Schema.mutable(Schema.Array(Member)),
      harness: Schema.optional(Schema.String),
      title: Schema.optional(Schema.String),
      parentThreadId: Schema.optional(Schema.String),
      parentToolCallId: Schema.optional(Schema.String),
      createdAt: Schema.Finite,
      updatedAt: Schema.Finite,
      pinned: Schema.optional(Schema.Boolean),
      archived: Schema.optional(Schema.Boolean),
      usage: Schema.optional(Usage),
      metadata: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
    }),
    [Schema.Record(Schema.String, Schema.Unknown)],
  ),
);
const decodeEntry = Schema.decodeEffect(EntryJson);
const encodeEntry = Schema.encodeUnknownEffect(EntryJson);

interface Cursor {
  readonly updatedAt: number;
  readonly threadId: string;
}

const cursorPattern = /^(-?\d+(?:\.\d+)?):(.*)$/s;
const parseCursor = (cursor: string) => {
  const [, updatedAt, threadId] = cursorPattern.exec(cursor) ?? [];
  const isValid = updatedAt !== undefined && threadId !== undefined;
  return isValid
    ? Effect.succeed<Cursor>({ updatedAt: Number(updatedAt), threadId })
    : refuse("cursor", `Invalid session index cursor: ${cursor}`);
};

const defaultTenant = "";
const metadataPath = (key: string) => `$.metadata."${key.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

const whenGiven = <Value, Filter>(value: Value | undefined, filterOf: (value: Value) => Filter) =>
  value === undefined ? [] : [filterOf(value)];

interface StoredEntry {
  readonly entry: string;
  readonly revision: number;
}

export const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const runPromise = yield* FiberSet.makeRuntimePromise();

  const find = ({ tenantId = defaultTenant, threadId }: SessionIndexKey) =>
    sql<StoredEntry>`
      SELECT entry, revision FROM thread_index WHERE tenant_id = ${tenantId} AND thread_id = ${threadId}
    `.pipe(Effect.map(([stored]) => stored));

  const getVersioned = Effect.fn("ThreadIndexStore.getVersioned")(function* (key: SessionIndexKey) {
    const stored = yield* find(key);
    if (stored === undefined) return undefined;
    return { entry: yield* decodeEntry(stored.entry), revision: String(stored.revision) };
  });

  const write = Effect.fn("ThreadIndexStore.write")(function* (entry: SessionIndexEntry) {
    const encoded = yield* encodeEntry(entry);
    const [written] = yield* sql<{ readonly revision: number }>`
      INSERT OR REPLACE INTO thread_index (tenant_id, thread_id, updated_at, entry)
      VALUES (${entry.tenantId ?? defaultTenant}, ${entry.threadId}, ${entry.updatedAt}, ${encoded})
      RETURNING revision
    `;
    return String(written?.revision);
  });

  const writeIfCurrent = Effect.fn("ThreadIndexStore.writeIfCurrent")(function* ({
    entry,
    revision,
  }: Parameters<SessionIndexStore["upsertIf"]>[0]) {
    const stored = yield* find(entry);
    const current = stored === undefined ? null : String(stored.revision);
    if (current !== revision) return { ok: false, reason: "conflict" } as const;
    return { ok: true, revision: yield* write(entry) } as const;
  });

  const filtersOf = (options: ListOptions, after: Cursor | undefined) => [
    sql`tenant_id = ${options.tenantId ?? defaultTenant}`,
    ...(options.withArchived === true ? [] : [sql`coalesce(json_extract(entry, '$.archived'), 0) = 0`]),
    ...whenGiven(
      options.parentThreadId,
      (parentThreadId) => sql`json_extract(entry, '$.parentThreadId') IS ${parentThreadId}`,
    ),
    ...whenGiven(
      options.memberId,
      (memberId) => sql`EXISTS (
        SELECT 1 FROM json_each(entry, '$.members') AS member
        WHERE json_extract(member.value, '$.userId') = ${memberId}
      )`,
    ),
    ...whenGiven(
      options.search,
      (search) => sql`instr(lower(json_extract(entry, '$.title')), ${search.toLowerCase()}) > 0`,
    ),
    ...whenGiven(options.harness, (harness) => sql`json_extract(entry, '$.harness') = ${harness}`),
    ...Object.entries(options.metadata ?? {}).map(
      ([key, value]) => sql`json_extract(entry, ${metadataPath(key)}) = ${value}`,
    ),
    ...whenGiven(
      after,
      ({ updatedAt, threadId }) => sql`(updated_at < ${updatedAt}
        OR (updated_at = ${updatedAt} AND thread_id > ${threadId}))`,
    ),
  ];

  const list = Effect.fn("ThreadIndexStore.list")(function* (options: ListOptions = {}) {
    const after = options.cursor === undefined ? undefined : yield* parseCursor(options.cursor);
    const rows = yield* sql<StoredEntry>`
      SELECT entry, revision FROM thread_index
      WHERE ${sql.and(filtersOf(options, after))}
      ORDER BY updated_at DESC, thread_id ASC
      LIMIT ${options.limit === undefined ? -1 : options.limit + 1}
    `;
    const page = options.limit === undefined ? rows : rows.slice(0, options.limit);
    const entries = yield* Effect.forEach(page, ({ entry }) => decodeEntry(entry), { concurrency: 1 });
    const last = entries.at(-1);
    const hasMore = rows.length > page.length && last !== undefined;
    return hasMore ? { entries, cursor: `${last.updatedAt}:${last.threadId}`, truncated: true } : { entries };
  });

  return ThreadIndexStore.of({
    get: (key) => runPromise(Effect.map(getVersioned(key), (stored) => stored?.entry)),
    getVersioned: (key) => runPromise(getVersioned(key)),
    upsert: (entry) => runPromise(Effect.asVoid(write(entry))),
    upsertIf: (input) => runPromise(sql.withTransaction(writeIfCurrent(input))),
    list: (options) => runPromise(list(options)),
    delete: ({ tenantId = defaultTenant, threadId }) =>
      runPromise(
        Effect.asVoid(
          sql`DELETE FROM thread_index WHERE tenant_id = ${tenantId} AND thread_id = ${threadId}`,
        ),
      ),
  });
});

export const layer = Layer.effect(ThreadIndexStore, make);
