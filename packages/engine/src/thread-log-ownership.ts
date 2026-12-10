import type { LogStore, OrphanedLog } from "@tanstack/ai-persistence";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import type * as SqlClient from "effect/sql/SqlClient";

import { refuse } from "./thread-store-contract";

export type LogStoreArg<Method extends keyof LogStore> = Parameters<LogStore[Method]>[0];

export interface OwnerRow {
  readonly epoch: number;
  readonly head: number;
  readonly first_seq: number;
  readonly owner_id: string | null;
  readonly expires_at: number | null;
  readonly released: number;
  readonly deleted: number;
  readonly affinity: string | null;
  readonly pin_expires_at: number | null;
}

interface OrphanCandidate {
  readonly log_id: string;
  readonly harness: string | null;
  readonly owner_id: string | null;
  readonly expires_at: number | null;
  readonly released: number;
  readonly wake_at: number | null;
  readonly affinity: string | null;
  readonly first_offer_harness: string | null;
  readonly pending_at: number | null;
  readonly pin_expires_at: number | null;
}

type Acquired = NonNullable<Awaited<ReturnType<LogStore["acquireOwnership"]>>>;

const requireTtl = (ttlMs: number) =>
  ttlMs > 0 ? Effect.void : refuse("range", `ttlMs must be more than 0, got ${ttlMs}.`);

const isHeld = (row: { readonly owner_id: string | null; readonly released: number }) =>
  row.owner_id !== null && row.released === 0;

const isLive = (owner: OwnerRow, now: number) => isHeld(owner) && (owner.expires_at ?? 0) > now;

const due = (row: OrphanCandidate, reason: OrphanedLog["reason"], dueAt: number | null) => ({
  orphan: { logId: row.log_id, harness: row.harness ?? row.first_offer_harness ?? "", reason },
  dueAt: dueAt ?? 0,
});

const orphanRules: ReadonlyArray<{
  readonly applies: (row: OrphanCandidate, now: number) => boolean;
  readonly orphan: (row: OrphanCandidate, now: number) => ReturnType<typeof due> | undefined;
}> = [
  {
    applies: isHeld,
    orphan: (row, now) => ((row.expires_at ?? 0) <= now ? due(row, "expired", row.expires_at) : undefined),
  },
  { applies: (row) => row.pending_at !== null, orphan: (row) => due(row, "offered", row.pending_at) },
  {
    applies: (row, now) => row.owner_id !== null && row.wake_at !== null && row.wake_at <= now,
    orphan: (row) => due(row, "wake", row.wake_at),
  },
];

const orphanOf = (row: OrphanCandidate, now: number) =>
  orphanRules.find((rule) => rule.applies(row, now))?.orphan(row, now);

const isPinnedElsewhere = (
  row: Pick<OrphanCandidate, "affinity" | "pin_expires_at">,
  affinity: string | undefined,
  now: number,
) => row.affinity !== null && row.affinity !== affinity && (row.pin_expires_at ?? 0) > now;

export const ownershipQueries = (sql: SqlClient.SqlClient) => {
  const ensureOwner = (logId: string) =>
    sql`INSERT INTO thread_log_owners (log_id) VALUES (${logId}) ON CONFLICT (log_id) DO NOTHING`;

  const ownerOf = (logId: string) =>
    sql<OwnerRow>`
      SELECT epoch, head, first_seq, owner_id, expires_at, released, deleted, affinity,
        (SELECT host.expires_at FROM thread_log_hosts host
          WHERE host.host_id = owner.affinity) AS pin_expires_at
      FROM thread_log_owners owner WHERE owner.log_id = ${logId}
    `.pipe(Effect.map(([owner]) => owner));

  const acquire = Effect.fn("ThreadLogStore.acquireOwnership")(function* ({
    logId,
    harness,
    ownerId,
    ttlMs,
    affinity,
  }: LogStoreArg<"acquireOwnership">) {
    yield* requireTtl(ttlMs);
    const now = yield* Clock.currentTimeMillis;
    yield* ensureOwner(logId);
    const owner = yield* ownerOf(logId);
    if (owner === undefined) return Option.none();
    const live = isLive(owner, now);
    if (live && owner.owner_id !== ownerId) return Option.none();
    if (isPinnedElsewhere(owner, affinity, now)) return Option.none();
    if (live) {
      yield* sql`UPDATE thread_log_owners SET expires_at = ${now + ttlMs} WHERE log_id = ${logId}`;
      return Option.some<Acquired>({ epoch: owner.epoch });
    }
    const epoch = owner.epoch + 1;
    yield* sql`
      UPDATE thread_log_owners
      SET epoch = ${epoch}, owner_id = ${ownerId}, harness = ${harness}, expires_at = ${now + ttlMs},
          released = 0, deleted = 0, wake_at = NULL
      WHERE log_id = ${logId}
    `;
    const expired = isHeld(owner) && owner.owner_id !== ownerId;
    return Option.some<Acquired>(expired ? { epoch, expired: true } : { epoch });
  });

  const renew = Effect.fn("ThreadLogStore.renewOwnership")(function* ({
    logId,
    ownerId,
    epoch,
    ttlMs,
  }: LogStoreArg<"renewOwnership">) {
    yield* requireTtl(ttlMs);
    const now = yield* Clock.currentTimeMillis;
    const renewed = yield* sql`
      UPDATE thread_log_owners SET expires_at = ${now + ttlMs}
      WHERE log_id = ${logId} AND owner_id = ${ownerId} AND epoch = ${epoch} AND released = 0
      RETURNING log_id
    `;
    return renewed.length > 0;
  });

  const release = Effect.fn("ThreadLogStore.releaseOwnership")(function* ({
    logId,
    ownerId,
    epoch,
    wakeInMs,
  }: LogStoreArg<"releaseOwnership">) {
    const isWakeValid = wakeInMs === undefined || wakeInMs >= 0;
    if (!isWakeValid) return yield* refuse("range", `wakeInMs must be 0 or more, got ${wakeInMs}.`);
    const now = yield* Clock.currentTimeMillis;
    const wakeAt = wakeInMs === undefined ? null : now + wakeInMs;
    yield* sql`
      UPDATE thread_log_owners SET released = 1, wake_at = coalesce(${wakeAt}, wake_at)
      WHERE log_id = ${logId} AND owner_id = ${ownerId} AND epoch = ${epoch} AND released = 0
    `;
  });

  const markHostAlive = Effect.fn("ThreadLogStore.markHostAlive")(function* ({
    hostId,
    ttlMs,
  }: LogStoreArg<"markHostAlive">) {
    yield* requireTtl(ttlMs);
    const now = yield* Clock.currentTimeMillis;
    yield* sql`
      INSERT INTO thread_log_hosts (host_id, expires_at) VALUES (${hostId}, ${now + ttlMs})
      ON CONFLICT (host_id) DO UPDATE SET expires_at = excluded.expires_at
    `;
  });

  const listWithoutOwner = Effect.fn("ThreadLogStore.listLogsWithoutOwner")(function* ({
    limit,
    harnesses,
    affinity,
  }: LogStoreArg<"listLogsWithoutOwner">) {
    const now = yield* Clock.currentTimeMillis;
    const candidates = yield* sql<OrphanCandidate>`
      SELECT owner.log_id, owner.harness, owner.owner_id, owner.expires_at, owner.released, owner.wake_at,
        owner.affinity,
        (SELECT offer.harness FROM thread_log_offers offer
          WHERE offer.log_id = owner.log_id ORDER BY offer.id LIMIT 1) AS first_offer_harness,
        (SELECT offer.offered_at FROM thread_log_offers offer
          WHERE offer.log_id = owner.log_id AND offer.consumed = 0 ORDER BY offer.id LIMIT 1) AS pending_at,
        (SELECT host.expires_at FROM thread_log_hosts host
          WHERE host.host_id = owner.affinity) AS pin_expires_at
      FROM thread_log_owners owner
      WHERE (owner.owner_id IS NOT NULL AND owner.released = 0 AND owner.expires_at <= ${now})
        OR (owner.owner_id IS NOT NULL AND owner.released = 1 AND owner.wake_at <= ${now})
        OR EXISTS (
          SELECT 1 FROM thread_log_offers offer WHERE offer.log_id = owner.log_id AND offer.consumed = 0
        )
    `;
    return candidates
      .filter((row) => !isPinnedElsewhere(row, affinity, now))
      .flatMap((row) => orphanOf(row, now) ?? [])
      .filter(({ orphan }) => harnesses === undefined || harnesses.includes(orphan.harness))
      .toSorted((left, right) => left.dueAt - right.dueAt)
      .slice(0, Math.max(limit, 0))
      .map(({ orphan }) => orphan);
  });

  return { ensureOwner, ownerOf, acquire, renew, release, markHostAlive, listWithoutOwner };
};
