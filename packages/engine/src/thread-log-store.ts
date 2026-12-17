import {
  LogConflictError,
  type LogStore,
  LogTruncatedError,
  NO_OWNER_EPOCH,
  OwnershipLostError,
} from "@tanstack/ai-persistence";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FiberSet from "effect/FiberSet";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";

import { type LogStoreArg, ownershipQueries, type OwnerRow } from "./thread-log-ownership";
import { refuse } from "./thread-store-contract";
import { turnProjection } from "./thread-turn-projector";

type Listener = () => void;

class ListenerFailure extends Data.TaggedError("ListenerFailure")<{ readonly cause: unknown }> {}

export class ThreadLogListeners extends Context.Service<
  ThreadLogListeners,
  {
    readonly subscribe: (logId: string, listener: Listener) => () => void;
    readonly notify: (logId: string) => Effect.Effect<void>;
  }
>()("@cogwork/engine/thread-log-store/ThreadLogListeners") {}

const callListener = (logId: string) => (listener: Listener) =>
  Effect.try({ try: listener, catch: (cause) => new ListenerFailure({ cause }) }).pipe(
    Effect.catch(({ cause }) => Console.error("thread log listener failed", logId, cause)),
  );

function subscribeTo(listeners: Map<string, Set<Listener>>, logId: string, listener: Listener) {
  const ofLog = listeners.get(logId) ?? new Set<Listener>();
  listeners.set(logId, ofLog.add(listener));
  return () => {
    ofLog.delete(listener);
  };
}

function listenersService() {
  const listeners = new Map<string, Set<Listener>>();
  return ThreadLogListeners.of({
    subscribe: (logId, listener) => subscribeTo(listeners, logId, listener),
    notify: (logId) =>
      Effect.suspend(() =>
        Effect.forEach([...(listeners.get(logId) ?? [])], callListener(logId), {
          concurrency: 1,
          discard: true,
        }),
      ),
  });
}

export const listenersLayer = Layer.sync(ThreadLogListeners, listenersService);

export class ThreadLogStore extends Context.Service<ThreadLogStore, LogStore>()(
  "@cogwork/engine/thread-log-store/ThreadLogStore",
) {}

const LogRecordJson = Schema.fromJsonString(
  Schema.StructWithRest(Schema.Struct({ type: Schema.String }), [
    Schema.Record(Schema.String, Schema.Unknown),
  ]),
);
const encodeRecord = Schema.encodeEffect(LogRecordJson);
const decodeEntries = Schema.decodeUnknownEffect(
  Schema.mutable(Schema.Array(Schema.Struct({ seq: Schema.Finite, record: LogRecordJson }))),
);
const decodeOffers = Schema.decodeUnknownEffect(
  Schema.mutable(
    Schema.Array(Schema.Struct({ inputId: Schema.String, record: LogRecordJson, offeredAt: Schema.Finite })),
  ),
);
const SnapshotJson = Schema.fromJsonString(
  Schema.Struct({ version: Schema.String, state: Schema.optional(Schema.Unknown) }),
);
const decodeSnapshot = Schema.decodeEffect(SnapshotJson);
const encodeSnapshot = Schema.encodeEffect(SnapshotJson);

const canWrite = (owner: OwnerRow, epoch: number) =>
  owner.deleted === 0 && owner.released === 0 && owner.epoch === epoch;

export const make = Effect.gen(function* () {
  const sql = yield* SqlClient.SqlClient;
  const listeners = yield* ThreadLogListeners;
  const runPromise = yield* FiberSet.makeRuntimePromise();
  const ownership = ownershipQueries(sql);
  const turns = turnProjection(sql);

  const requireOwner = Effect.fn("ThreadLogStore.requireOwner")(function* (logId: string, epoch: number) {
    const owner = yield* ownership.ownerOf(logId);
    const isOwner = owner !== undefined && epoch !== NO_OWNER_EPOCH && canWrite(owner, epoch);
    return isOwner ? owner : yield* Effect.fail(new OwnershipLostError(logId, epoch));
  });

  const consumeOffers = Effect.fn("ThreadLogStore.consumeOffers")(function* (
    logId: string,
    consumes: ReadonlyArray<string>,
  ) {
    if (consumes.length === 0) return;
    const consumed = yield* sql<{ readonly input_id: string }>`
      UPDATE thread_log_offers SET consumed = 1
      WHERE log_id = ${logId} AND consumed = 0 AND ${sql.in("input_id", consumes)}
      RETURNING input_id
    `;
    const missing = consumes.find((inputId) => !consumed.some((row) => row.input_id === inputId));
    if (missing === undefined) return;
    return yield* refuse("type", `Input ${missing} is not a pending offer of log ${logId}.`);
  });

  const append = Effect.fn("ThreadLogStore.append")(function* ({
    logId,
    seq,
    epoch,
    records,
    consumes = [],
  }: LogStoreArg<"append">) {
    if (records.length === 0 && consumes.length === 0) return;
    yield* ownership.ensureOwner(logId);
    const owner = yield* ownership.ownerOf(logId);
    const isWriter = owner !== undefined && canWrite(owner, epoch);
    if (!isWriter) return yield* Effect.fail(new OwnershipLostError(logId, epoch));
    if (seq !== owner.head + 1) return yield* Effect.fail(new LogConflictError(logId, seq));
    yield* consumeOffers(logId, consumes);
    const encoded = yield* Effect.forEach(records, (record) => encodeRecord(record), { concurrency: 1 });
    yield* sql.afterCommit(listeners.notify(logId));
    const rows = encoded.map((record, index) => ({ log_id: logId, seq: seq + index, record }));
    if (!Arr.isArrayNonEmpty(rows)) return;
    yield* sql`INSERT INTO thread_log_records ${sql.insert(rows)}`;
    yield* sql`UPDATE thread_log_owners SET head = ${seq + rows.length - 1} WHERE log_id = ${logId}`;
    yield* turns.project(
      logId,
      records.map((record, index) => ({ seq: seq + index, record })),
    );
  });

  const read = Effect.fn("ThreadLogStore.read")(function* ({
    logId,
    after = 0,
    limit = -1,
  }: LogStoreArg<"read">) {
    const firstSeq = (yield* ownership.ownerOf(logId))?.first_seq ?? 1;
    if (after < firstSeq - 1) return yield* Effect.fail(new LogTruncatedError(logId, firstSeq));
    const rows = yield* sql`
      SELECT seq, record FROM thread_log_records
      WHERE log_id = ${logId} AND seq > ${after}
      ORDER BY seq LIMIT ${limit}
    `;
    return yield* decodeEntries(rows);
  });

  const offerInput = Effect.fn("ThreadLogStore.offerInput")(function* ({
    logId,
    harness,
    inputId,
    record,
  }: LogStoreArg<"offerInput">) {
    const encoded = yield* encodeRecord(record);
    yield* ownership.ensureOwner(logId);
    if ((yield* ownership.ownerOf(logId))?.deleted === 1) return "deleted" as const;
    const [previous] = yield* sql<{ readonly record: string }>`
      SELECT record FROM thread_log_offers WHERE log_id = ${logId} AND input_id = ${inputId}
    `;
    if (previous?.record === encoded) return "duplicate" as const;
    if (previous !== undefined) return "conflict" as const;
    const offeredAt = yield* Clock.currentTimeMillis;
    yield* sql`
      INSERT INTO thread_log_offers (log_id, input_id, harness, record, offered_at)
      VALUES (${logId}, ${inputId}, ${harness}, ${encoded}, ${offeredAt})
    `;
    yield* sql.afterCommit(listeners.notify(logId));
    return "offered" as const;
  });

  const listOfferedInputs = Effect.fn("ThreadLogStore.listOfferedInputs")(function* ({
    logId,
  }: LogStoreArg<"listOfferedInputs">) {
    const rows = yield* sql`
      SELECT input_id AS inputId, record, offered_at AS offeredAt FROM thread_log_offers
      WHERE log_id = ${logId} AND consumed = 0 ORDER BY id
    `;
    return yield* decodeOffers(rows);
  });

  const getSnapshot = Effect.fn("ThreadLogStore.getSnapshot")(function* ({
    logId,
  }: LogStoreArg<"getSnapshot">) {
    const [row] = yield* sql<{ readonly seq: number; readonly snapshot: string }>`
      SELECT seq, snapshot FROM thread_log_snapshots WHERE log_id = ${logId}
    `;
    if (row === undefined) return Option.none();
    const { version, state } = yield* decodeSnapshot(row.snapshot);
    return Option.some({ seq: row.seq, version, state });
  });

  const putSnapshot = Effect.fn("ThreadLogStore.putSnapshot")(function* ({
    logId,
    epoch,
    seq,
    version,
    state,
  }: LogStoreArg<"putSnapshot">) {
    const owner = yield* requireOwner(logId, epoch);
    const isInRange = seq <= owner.head && seq >= owner.first_seq - 1;
    if (!isInRange) {
      return yield* refuse(
        "range",
        `Snapshot position ${seq} of log ${logId} is not from ${owner.first_seq - 1} to ${owner.head}.`,
      );
    }
    const snapshot = yield* encodeSnapshot({ version, state });
    yield* sql`
      INSERT INTO thread_log_snapshots (log_id, seq, snapshot) VALUES (${logId}, ${seq}, ${snapshot})
      ON CONFLICT (log_id) DO UPDATE SET seq = excluded.seq, snapshot = excluded.snapshot
    `;
  });

  const truncate = Effect.fn("ThreadLogStore.truncate")(function* ({
    logId,
    epoch,
    beforeSeq,
  }: LogStoreArg<"truncate">) {
    const owner = yield* requireOwner(logId, epoch);
    const [snapshot] = yield* sql<{ readonly seq: number }>`
      SELECT seq FROM thread_log_snapshots WHERE log_id = ${logId}
    `;
    const isCovered = snapshot !== undefined && snapshot.seq >= beforeSeq - 1;
    if (!isCovered) {
      return yield* refuse(
        "range",
        `Log ${logId} has no snapshot at position ${beforeSeq - 1} or later, so it keeps the records before ${beforeSeq}.`,
      );
    }
    if (beforeSeq <= owner.first_seq) return;
    yield* sql`DELETE FROM thread_log_records WHERE log_id = ${logId} AND seq < ${beforeSeq}`;
    yield* sql`UPDATE thread_log_owners SET first_seq = ${beforeSeq} WHERE log_id = ${logId}`;
  });

  const deleteLog = Effect.fn("ThreadLogStore.deleteLog")(function* ({ logId }: LogStoreArg<"deleteLog">) {
    yield* ownership.ensureOwner(logId);
    yield* sql`DELETE FROM thread_log_records WHERE log_id = ${logId}`;
    yield* sql`DELETE FROM thread_log_snapshots WHERE log_id = ${logId}`;
    yield* sql`DELETE FROM thread_log_offers WHERE log_id = ${logId}`;
    yield* sql`
      UPDATE thread_log_owners
      SET head = 0, first_seq = 1, deleted = 1, affinity = NULL, wake_at = NULL,
          released = CASE WHEN owner_id IS NULL THEN released ELSE 1 END
      WHERE log_id = ${logId}
    `;
    yield* sql.afterCommit(listeners.notify(logId));
  });

  const pinToWorkers = Effect.fn("ThreadLogStore.pinToWorkers")(function* ({
    logId,
    epoch,
    affinity,
  }: LogStoreArg<"pinToWorkers">) {
    yield* requireOwner(logId, epoch);
    yield* sql`UPDATE thread_log_owners SET affinity = ${affinity} WHERE log_id = ${logId}`;
  });

  return ThreadLogStore.of({
    append: (batch) => runPromise(sql.withTransaction(append(batch))),
    read: (query) => runPromise(sql.withTransaction(read(query))),
    subscribe: ({ logId, listener }) => listeners.subscribe(logId, listener),
    acquireOwnership: (claim) =>
      runPromise(Effect.map(sql.withTransaction(ownership.acquire(claim)), Option.getOrNull)),
    renewOwnership: (claim) => runPromise(ownership.renew(claim)),
    releaseOwnership: (claim) => runPromise(ownership.release(claim)),
    pinToWorkers: (pin) => runPromise(sql.withTransaction(pinToWorkers(pin))),
    markHostAlive: (beat) => runPromise(ownership.markHostAlive(beat)),
    listLogsWithoutOwner: (query) => runPromise(ownership.listWithoutOwner(query)),
    offerInput: (input) => runPromise(sql.withTransaction(offerInput(input))),
    listOfferedInputs: (query) => runPromise(listOfferedInputs(query)),
    getSnapshot: (query) => runPromise(Effect.map(getSnapshot(query), Option.getOrNull)),
    putSnapshot: (snapshot) => runPromise(sql.withTransaction(putSnapshot(snapshot))),
    truncate: (cut) => runPromise(sql.withTransaction(truncate(cut))),
    deleteLog: (target) => runPromise(sql.withTransaction(deleteLog(target))),
  });
});

export const layer = Layer.effect(ThreadLogStore, make);
