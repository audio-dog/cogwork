import type { RunEvent, RunId } from "@cogwork/contracts";
import { ControlStoreSchema } from "@cogwork/engine";
import type * as SqliteClient from "@effect/sql-sqlite-node/SqliteClient";
import { and, eq, sql } from "drizzle-orm";
import type * as SQLiteNodeDrizzle from "drizzle-orm/effect-sqlite-node";
import * as Effect from "effect/Effect";

const { runEvents, runs } = ControlStoreSchema;

export const appendRunEvent = (
  db: Effect.Success<ReturnType<typeof SQLiteNodeDrizzle.makeWithDefaults>>,
  sqlClient: SqliteClient.SqliteClient,
  runId: RunId,
  event: RunEvent,
) => {
  const values = {
    runId,
    seq: event.seq,
    type: event.type,
    name: event.name,
    data: event.data,
    at: event.atMillis,
  };
  return sqlClient.withTransaction(
    Effect.gen(function* () {
      const inserted = yield* db
        .insert(runEvents)
        .values(values)
        .onConflictDoNothing()
        .returning({ seq: runEvents.seq })
        .all();
      if (inserted.length === 0) {
        yield* db
          .update(runEvents)
          .set(values)
          .where(and(eq(runEvents.runId, runId), eq(runEvents.seq, event.seq)))
          .run();
        yield* db.update(runs).set({ eventBytes: null }).where(eq(runs.id, runId)).run();
        return;
      }
      yield* db
        .update(runs)
        .set({
          eventCount: sql`${runs.eventCount} + 1`,
          eventBytes: sql`${runs.eventBytes} + length(cast(${event.data} as blob))`,
        })
        .where(eq(runs.id, runId))
        .run();
    }),
  );
};
