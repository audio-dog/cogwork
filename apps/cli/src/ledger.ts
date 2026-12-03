import type {
  BranchName,
  RunEvent,
  RunId,
  RunPlan,
  RunRecord,
  Session,
  SessionId,
  WorkItemId,
  WorkspaceId,
} from "@cogwork/contracts";
import { workItemCandidates } from "@cogwork/contracts";
import { ControlStoreSchema, RunLedger } from "@cogwork/engine";
import * as SqliteClient from "@effect/sql-sqlite-node/SqliteClient";
import {
  and,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  lt,
  ne,
  notInArray,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import * as SQLiteNodeDrizzle from "drizzle-orm/effect-sqlite-node";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Option from "effect/Option";
import * as SqlError from "effect/sql/SqlError";
import * as Stream from "effect/Stream";

import {
  decodeAll,
  decodeEvent,
  decodeOrElse,
  decodeRun,
  decodeRunId,
  decodeRunPlan,
  decodeSession,
  decodeSessionId,
  decodeSummary,
  encodeRunPlan,
  type RunEventRow,
  type RunRow,
  type RunSummaryRow,
  runColumns,
  runRecordFromRow,
  runRecordSelection,
  runSummaryFromRow,
  runSummarySelection,
  runValues,
  sessionFromRow,
  sessionValues,
} from "./ledger-rows";

const { runEvents, runPlans, runs, sessions } = ControlStoreSchema;

export const runLedgerAppendDuration = Metric.timer("cogwork_run_ledger_append_duration", {
  description: "Time to append one event to the Run ledger.",
});

const unresumableStatuses = ["interrupted", "crashed", "exhausted"];

const itemRuns = (workspace: WorkspaceId, workItem: WorkItemId) =>
  and(eq(runs.workspace, workspace), eq(runs.workItem, workItem));

const newestRunFirst = [desc(runs.startedAt), desc(sql<number>`rowid`)] as const;

const runPlanError = (message: string) =>
  Effect.fail(
    RunLedger.RunLedgerError.make({ operation: RunLedger.acceptRunOperation, message, retryable: false }),
  );

const isRetryableCause = (cause: Cause.Cause<unknown>) =>
  cause.reasons.some(
    (reason) => Cause.isFailReason(reason) && SqlError.isSqlError(reason.error) && reason.error.isRetryable,
  );

const make = Effect.fn("ledger.make")(function* () {
  const db = yield* SQLiteNodeDrizzle.makeWithDefaults();
  const sqlClient = yield* SqliteClient.SqliteClient;

  // Taken as a thunk: building the query runs Drizzle's compiler, which can throw before any
  // Effect exists to fail.
  const swallow = <A, E>(operation: string, query: () => Effect.Effect<A, E>, fallback: () => A) =>
    Effect.suspend(query).pipe(
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.interrupt
          : Effect.gen(function* () {
              yield* Effect.logWarning(`run ledger ${operation} failed`, { cause: Cause.pretty(cause) });
              return fallback();
            }),
      ),
    );

  const write = <E>(operation: string, query: () => Effect.Effect<unknown, E>) =>
    Effect.asVoid(swallow(operation, query, () => undefined));

  const readRows = <A, E>(operation: string, query: () => Effect.Effect<ReadonlyArray<A>, E>) =>
    swallow(operation, query, (): ReadonlyArray<A> => []);

  const hardOperation = <A, E>(
    operation: RunLedger.RunLedgerError["operation"],
    query: () => Effect.Effect<A, E>,
  ) =>
    Effect.suspend(query).pipe(
      Effect.catchCause((cause) =>
        Cause.hasInterruptsOnly(cause)
          ? Effect.interrupt
          : Effect.fail(
              RunLedger.RunLedgerError.make({
                operation,
                message: Cause.pretty(cause),
                retryable: isRetryableCause(cause),
              }),
            ),
      ),
    );

  const hardWrite = <A, E>(query: () => Effect.Effect<A, E>) =>
    hardOperation(RunLedger.acceptRunOperation, query);

  const writeIds = <E>(
    operation: string,
    query: () => Effect.Effect<ReadonlyArray<{ readonly id: string }>, E>,
  ) =>
    readRows(operation, query).pipe(
      Effect.flatMap((rows) =>
        decodeAll(
          operation,
          decodeRunId,
          rows.map((row) => ({ rowId: row.id, value: row.id })),
        ),
      ),
    );

  const readRun = <E>(operation: string, query: () => Effect.Effect<RunRow | undefined, E>) =>
    swallow(operation, query, () => undefined).pipe(
      Effect.flatMap((row) =>
        row ? decodeOrElse(operation, row.id, decodeRun(runRecordFromRow(row)), null) : Effect.succeed(null),
      ),
    );

  const readRunSummary = <E>(operation: string, query: () => Effect.Effect<RunSummaryRow | undefined, E>) =>
    swallow(operation, query, () => undefined).pipe(
      Effect.flatMap((row) =>
        row
          ? decodeOrElse(operation, row.id, decodeSummary(runSummaryFromRow(row)), null)
          : Effect.succeed(null),
      ),
    );

  const latestRunWhere = (operation: string, where: SQL | undefined) =>
    readRun(operation, () =>
      db
        .select(runRecordSelection)
        .from(runs)
        .where(where)
        .orderBy(...newestRunFirst)
        .limit(1)
        .get(),
    );

  const readEventPage = Effect.fn("ledger.readEventPage")(function* (runId: RunId, afterSeq: number) {
    const rows = yield* hardOperation(RunLedger.readRunEventsOperation, () =>
      sqlClient.unsafe<RunEventRow>(
        `WITH candidates AS (
          SELECT
            seq,
            type,
            name,
            data,
            at,
            sum(length(CAST(data AS BLOB))) OVER (ORDER BY seq) AS page_bytes,
            row_number() OVER (ORDER BY seq) AS page_row
          FROM (
            SELECT seq, type, name, data, at
            FROM run_events
            WHERE run_id = ? AND seq > ?
            ORDER BY seq
            LIMIT ?
          )
        )
        SELECT seq, type, name, data, at
        FROM candidates
        WHERE page_row = 1 OR page_bytes <= ?
        ORDER BY seq`,
        [runId, afterSeq, RunLedger.runEventPageSize, RunLedger.runEventPageBudgetBytes],
      ),
    );
    const events = yield* decodeAll(
      "events",
      decodeEvent,
      rows.map((row) => ({
        rowId: `${runId}:${row.seq}`,
        value: {
          seq: row.seq,
          type: row.type,
          name: row.name,
          data: row.data,
          atMillis: row.at,
        },
      })),
    );
    return [events, Option.fromNullishOr(rows.at(-1)?.seq)] satisfies readonly [
      ReadonlyArray<RunEvent>,
      Option.Option<number>,
    ];
  });

  const service: RunLedger.CoreRunLedgerService = {
    acceptRun: Effect.fn("RunLedger.acceptRun")(function* (record: RunRecord, plan: RunPlan) {
      if (record.id !== plan.id) {
        return yield* runPlanError(`Run ${record.id} does not match Plan ${plan.id}`);
      }
      yield* hardWrite(() =>
        sqlClient.withTransaction(
          Effect.gen(function* () {
            yield* db.insert(runs).values(runValues(record)).run();
            yield* db
              .insert(runPlans)
              .values({ runId: record.id, plan: yield* encodeRunPlan(plan) })
              .run();
          }),
        ),
      );
      yield* RunLedger.logRunAccepted(record);
    }),

    getRunPlan: (runId: RunId) =>
      readRows("getRunPlan", () =>
        db.select({ plan: runPlans.plan }).from(runPlans).where(eq(runPlans.runId, runId)).limit(1).all(),
      ).pipe(
        Effect.flatMap(([row]) =>
          row ? decodeOrElse("getRunPlan", runId, decodeRunPlan(row.plan), null) : Effect.succeed(null),
        ),
      ),

    insertRun: (record: RunRecord) => {
      const values = runValues(record);
      return write("insertRun", () =>
        db.insert(runs).values(values).onConflictDoUpdate({ target: runs.id, set: values }).run(),
      );
    },

    updateRun: Effect.fn("RunLedger.updateRun")(function* (runId: RunId, patch: RunLedger.RunUpdate) {
      const runIds = yield* writeIds("updateRun", () =>
        db
          .update(runs)
          .set(runColumns(patch))
          .where(and(eq(runs.id, runId), eq(runs.status, "running")))
          .returning({ id: runs.id })
          .all(),
      );
      if (runIds.length === 0) return yield* RunLedger.logRunUpdateRefused(patch.status);
      yield* RunLedger.logRunsSettled(runIds, patch.status);
    }),

    setRunSession: (runId: RunId, session: SessionId) =>
      write("setRunSession", () => db.update(runs).set({ session }).where(eq(runs.id, runId)).run()),

    interruptRunning: Effect.fn("RunLedger.interruptRunning")(function* (
      startedFromMillis: number,
      endedAtMillis: number,
    ) {
      const runIds = yield* writeIds("interruptRunning", () =>
        db
          .update(runs)
          .set({ status: "interrupted", endedAt: endedAtMillis })
          .where(and(eq(runs.status, "running"), gte(runs.startedAt, startedFromMillis)))
          .returning({ id: runs.id })
          .all(),
      );
      yield* RunLedger.logRunsSettled(runIds, "interrupted");
      return runIds;
    }),

    interruptRunningBefore: Effect.fn("RunLedger.interruptRunningBefore")(function* (
      beforeMillis: number,
      endedAtMillis: number,
    ) {
      const runIds = yield* writeIds("interruptRunningBefore", () =>
        db
          .update(runs)
          .set({ status: "interrupted", endedAt: endedAtMillis })
          .where(and(eq(runs.status, "running"), lt(runs.startedAt, beforeMillis)))
          .returning({ id: runs.id })
          .all(),
      );
      yield* RunLedger.logRunsSettled(runIds, "interrupted");
      return runIds;
    }),

    insertSession: (session: Session) =>
      write("insertSession", () =>
        db.insert(sessions).values(sessionValues(session)).onConflictDoNothing().run(),
      ),

    getSession: (id) =>
      swallow(
        "getSession",
        () => db.select().from(sessions).where(eq(sessions.id, id)).get(),
        () => undefined,
      ).pipe(
        Effect.flatMap((row) =>
          row
            ? decodeOrElse("getSession", row.id, decodeSession(sessionFromRow(row)), null)
            : Effect.succeed(null),
        ),
      ),

    recordSessionHandle: (id, handle: string) =>
      write("recordSessionHandle", () =>
        db.update(sessions).set({ handle }).where(eq(sessions.id, id)).run(),
      ),

    sessionForBranch: (workspace: WorkspaceId, branch: BranchName) =>
      readRows("sessionForBranch", () =>
        db
          .select({ id: runs.id, session: runs.session })
          .from(runs)
          .where(and(eq(runs.workspace, workspace), eq(runs.branch, branch), isNotNull(runs.session)))
          .orderBy(desc(runs.startedAt), desc(sql<number>`"runs".rowid`))
          .limit(1)
          .all(),
      ).pipe(
        Effect.flatMap(([row]) =>
          row === undefined || row.session === null
            ? Effect.succeed(null)
            : decodeOrElse("sessionForBranch", row.id, decodeSessionId(row.session), null),
        ),
      ),

    sessionEvents: (session) =>
      readRows("sessionEvents", () =>
        db
          .select({
            runId: runs.id,
            seq: runEvents.seq,
            type: runEvents.type,
            name: runEvents.name,
            data: runEvents.data,
            at: runEvents.at,
          })
          .from(runEvents)
          .innerJoin(runs, eq(runs.id, runEvents.runId))
          .where(eq(runs.session, session))
          .orderBy(runs.startedAt, runEvents.seq)
          .all(),
      ).pipe(
        Effect.flatMap((rows) =>
          decodeAll(
            "sessionEvents",
            decodeEvent,
            rows.map((row) => ({
              rowId: `${row.runId}:${row.seq}`,
              value: {
                seq: row.seq,
                type: row.type,
                name: row.name,
                data: row.data,
                atMillis: row.at,
              },
            })),
          ),
        ),
      ),

    closeRunning: Effect.fn("RunLedger.closeRunning")(function* (
      workspace: WorkspaceId,
      workItem: WorkItemId,
      endedAtMillis: number,
    ) {
      const runIds = yield* writeIds("closeRunning", () =>
        db
          .update(runs)
          .set({ status: "failed", endedAt: endedAtMillis })
          .where(and(eq(runs.workspace, workspace), eq(runs.workItem, workItem), eq(runs.status, "running")))
          .returning({ id: runs.id })
          .all(),
      );
      yield* RunLedger.logRunsSettled(runIds, "failed");
      return runIds;
    }),

    crashRunning: Effect.fn("RunLedger.crashRunning")(function* (
      workspace: WorkspaceId,
      workItem: WorkItemId,
      endedAtMillis: number,
    ) {
      const runIds = yield* writeIds("crashRunning", () =>
        db
          .update(runs)
          .set({ status: "crashed", endedAt: endedAtMillis })
          .where(and(eq(runs.workspace, workspace), eq(runs.workItem, workItem), eq(runs.status, "running")))
          .returning({ id: runs.id })
          .all(),
      );
      yield* RunLedger.logRunsSettled(runIds, "crashed");
      return runIds;
    }),

    consecutiveCrashes: (workspace: WorkspaceId, workItem: WorkItemId, sinceMillis: number) =>
      readRows("consecutiveCrashes", () =>
        db
          .select({ count: sql<number>`count(*)` })
          .from(runs)
          .where(
            and(
              eq(runs.workspace, workspace),
              eq(runs.workItem, workItem),
              eq(runs.status, "crashed"),
              gt(runs.startedAt, sinceMillis),
              gt(
                runs.startedAt,
                sql<number>`coalesce((select max(${runs.startedAt}) from ${runs} where ${runs.workspace} = ${workspace} and ${runs.workItem} = ${workItem} and ${runs.status} <> 'crashed'), -1)`,
              ),
            ),
          )
          .all(),
      ).pipe(Effect.map((rows) => Number(rows[0]?.count ?? 0))),

    appendEvent: Effect.fn("RunLedger.appendEvent")(function* (runId: RunId, event: RunEvent) {
      const values = {
        runId,
        seq: event.seq,
        type: event.type,
        name: event.name,
        data: event.data,
        at: event.atMillis,
      };
      yield* write("appendEvent", () =>
        sqlClient
          .withTransaction(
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
                return;
              }
              yield* db
                .update(runs)
                .set({ eventCount: sql`${runs.eventCount} + 1` })
                .where(eq(runs.id, runId))
                .run();
            }),
          )
          .pipe(
            Effect.trackDuration(runLedgerAppendDuration),
            Effect.tap(() => RunLedger.logRunEventAppended(event)),
          ),
      );
    }),

    latestSeq: (runId: RunId) =>
      hardOperation(RunLedger.readRunEventsOperation, () =>
        db
          .select({ seq: sql<number | null>`max(${runEvents.seq})` })
          .from(runEvents)
          .where(eq(runEvents.runId, runId))
          .all(),
      ).pipe(Effect.map((rows) => rows[0]?.seq ?? null)),

    latestRunByBranch: (workspace: WorkspaceId, branch: BranchName) =>
      readRun("latestRunByBranch", () =>
        db
          .select(runRecordSelection)
          .from(runs)
          .innerJoin(sessions, eq(sessions.id, runs.session))
          .where(
            and(
              eq(runs.workspace, workspace),
              eq(runs.branch, branch),
              notInArray(runs.status, unresumableStatuses),
              or(eq(sessions.kind, "owned-transcript"), isNotNull(sessions.handle)),
            ),
          )
          .orderBy(desc(runs.startedAt), desc(sql<number>`"runs".rowid`))
          .limit(1)
          .get(),
      ),

    latestRunForItem: (workspace: WorkspaceId, workItem: WorkItemId) =>
      latestRunWhere("latestRunForItem", itemRuns(workspace, workItem)),

    runsForItem: (workspace: WorkspaceId, workItem: WorkItemId) =>
      hardOperation(RunLedger.readItemRunsOperation, () =>
        db.select(runRecordSelection).from(runs).where(itemRuns(workspace, workItem)).all(),
      ).pipe(
        Effect.flatMap((rows) =>
          decodeAll(
            "runsForItem",
            decodeRun,
            rows.map((row) => ({ rowId: row.id, value: runRecordFromRow(row) })),
          ),
        ),
      ),

    deleteRunsForItem: (workspace: WorkspaceId, workItem: WorkItemId) => {
      const item = itemRuns(workspace, workItem);
      const itemRunIds = db.select({ id: runs.id }).from(runs).where(item);
      const keptSessions = db
        .select({ session: runs.session })
        .from(runs)
        .where(and(isNotNull(runs.session), or(ne(runs.workspace, workspace), ne(runs.workItem, workItem))));
      const itemSessions = db.select({ session: runs.session }).from(runs).where(item);
      return hardOperation(RunLedger.deleteItemRunsOperation, () =>
        sqlClient.withTransaction(
          Effect.gen(function* () {
            yield* db.delete(runEvents).where(inArray(runEvents.runId, itemRunIds)).run();
            yield* db.delete(runPlans).where(inArray(runPlans.runId, itemRunIds)).run();
            yield* db
              .delete(sessions)
              .where(and(inArray(sessions.id, itemSessions), notInArray(sessions.id, keptSessions)))
              .run();
            yield* db.delete(runs).where(item).run();
          }),
        ),
      );
    },

    launchedRunsSince: (sinceMillis: number) =>
      hardOperation(RunLedger.countRunsOperation, () =>
        db
          .select({ count: sql<number>`count(*)` })
          .from(runs)
          .where(and(gte(runs.startedAt, sinceMillis), ne(runs.status, "declined")))
          .all(),
      ).pipe(Effect.map((rows) => Number(rows[0]?.count ?? 0))),

    resolveWatchTarget: (workItem: WorkItemId) =>
      readRun("resolveWatchTarget", () =>
        db
          .select(runRecordSelection)
          .from(runs)
          .where(inArray(runs.workItem, [...workItemCandidates(workItem)]))
          .orderBy(desc(sql<boolean>`${runs.status} = 'running'`), desc(runs.startedAt))
          .limit(1)
          .get(),
      ),

    listRuns: (limit: number) =>
      readRows("listRuns", () =>
        db.select(runSummarySelection).from(runs).orderBy(desc(runs.startedAt)).limit(limit).all(),
      ).pipe(
        Effect.flatMap((rows) =>
          decodeAll(
            "listRuns",
            decodeSummary,
            rows.map((row) => ({
              rowId: row.id,
              value: runSummaryFromRow(row),
            })),
          ),
        ),
      ),

    runningRuns: readRows("runningRuns", () =>
      db
        .select(runSummarySelection)
        .from(runs)
        .where(eq(runs.status, "running"))
        .orderBy(desc(runs.startedAt))
        .all(),
    ).pipe(
      Effect.flatMap((rows) =>
        decodeAll(
          "runningRuns",
          decodeSummary,
          rows.map((row) => ({
            rowId: row.id,
            value: runSummaryFromRow(row),
          })),
        ),
      ),
    ),

    getRun: (runId: RunId) =>
      readRun("getRun", () => db.select(runRecordSelection).from(runs).where(eq(runs.id, runId)).get()),

    getRunSummary: (runId: RunId) =>
      readRunSummary("getRunSummary", () =>
        db.select(runSummarySelection).from(runs).where(eq(runs.id, runId)).get(),
      ),

    events: (runId: RunId) => Stream.paginate(-1, (afterSeq) => readEventPage(runId, afterSeq)),
  };

  return service;
});

export const layer = Layer.effect(RunLedger.CoreRunLedger, make());
