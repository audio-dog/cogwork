import type { RunRecord, Session, TokenUsage } from "@cogwork/contracts";
import {
  RunEvent as RunEventSchema,
  RunId as RunIdSchema,
  RunPlan as RunPlanSchema,
  RunRecord as RunRecordSchema,
  RunSummary as RunSummarySchema,
  SessionId,
  Session as SessionSchema,
} from "@cogwork/contracts";
import { ControlStoreSchema } from "@cogwork/engine";
import { and, gte, isNull, ne, or } from "drizzle-orm";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

const { runs } = ControlStoreSchema;

const launched = or(ne(runs.status, "declined"), isNull(runs.totalTokens), ne(runs.totalTokens, 0));

export const launchedSince = (sinceMillis: number) => and(gte(runs.startedAt, sinceMillis), launched);

export const runColumns = (record: {
  readonly usage: TokenUsage | null;
  readonly status: string;
  readonly endedAtMillis: number | null;
}) => ({
  inputTokens: record.usage?.inputTokens ?? null,
  outputTokens: record.usage?.outputTokens ?? null,
  totalTokens: record.usage?.totalTokens ?? null,
  estimated: record.usage?.estimated ?? null,
  status: record.status,
  endedAt: record.endedAtMillis,
});

export const runValues = (record: RunRecord) => {
  const columns = runColumns(record);
  return {
    id: record.id,
    workspace: record.workspace,
    workItem: record.workItem,
    subjectTitle: record.subject?.title ?? null,
    subjectUrl: record.subject?.url ?? null,
    workflow: record.workflow ?? null,
    operation: record.operation,
    harness: record.harness,
    branch: record.branch,
    session: record.session,
    startedAt: record.startedAtMillis,
    ...columns,
  };
};

export const sessionValues = (session: Session) => ({
  id: session.id,
  workspace: session.workspace,
  harness: session.harness,
  kind: session.kind,
  handle: session.kind === "opaque-handle" ? session.handle : null,
  createdAt: session.createdAtMillis,
});

export const sessionFromRow = (row: {
  readonly id: string;
  readonly workspace: string;
  readonly harness: string;
  readonly kind: string;
  readonly handle: string | null;
  readonly createdAt: number;
}) => {
  const base = {
    kind: row.kind,
    id: row.id,
    workspace: row.workspace,
    harness: row.harness,
    createdAtMillis: row.createdAt,
  };
  return row.kind === "opaque-handle" ? { ...base, handle: row.handle } : base;
};

const usageOf = (row: {
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly totalTokens: number | null;
  readonly estimated: boolean | null;
}): TokenUsage | null => {
  const counts = [
    ["inputTokens", row.inputTokens],
    ["outputTokens", row.outputTokens],
    ["totalTokens", row.totalTokens],
  ] as const;
  const present = counts.flatMap(([field, count]) => (count === null ? [] : [[field, count] as const]));
  return Option.liftPredicate(present, Arr.isReadonlyArrayNonEmpty).pipe(
    Option.map((entries) => Object.fromEntries(entries)),
    Option.map((usage) => (row.estimated ? { ...usage, estimated: true } : usage)),
    Option.getOrNull,
  );
};

export const runRecordSelection = {
  id: runs.id,
  workspace: runs.workspace,
  workItem: runs.workItem,
  subjectTitle: runs.subjectTitle,
  subjectUrl: runs.subjectUrl,
  workflow: runs.workflow,
  operation: runs.operation,
  harness: runs.harness,
  branch: runs.branch,
  session: runs.session,
  inputTokens: runs.inputTokens,
  outputTokens: runs.outputTokens,
  totalTokens: runs.totalTokens,
  estimated: runs.estimated,
  status: runs.status,
  startedAt: runs.startedAt,
  endedAt: runs.endedAt,
};

export const runSummarySelection = {
  ...runRecordSelection,
  eventCount: runs.eventCount,
  eventsPrunedAt: runs.eventsPrunedAt,
};

export const runRecordFromRow = (row: {
  readonly id: string;
  readonly workspace: string;
  readonly workItem: string;
  readonly subjectTitle: string | null;
  readonly subjectUrl: string | null;
  readonly workflow: string | null;
  readonly operation: string;
  readonly harness: string;
  readonly branch: string | null;
  readonly session: string | null;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly totalTokens: number | null;
  readonly estimated: boolean | null;
  readonly status: string;
  readonly startedAt: number;
  readonly endedAt: number | null;
}) => {
  const record = {
    id: row.id,
    workspace: row.workspace,
    workItem: row.workItem,
    operation: row.operation,
    harness: row.harness,
    branch: row.branch,
    session: row.session,
    usage: usageOf(row),
    status: row.status,
    startedAtMillis: row.startedAt,
    endedAtMillis: row.endedAt,
  };
  const withSubject =
    row.subjectTitle === null
      ? record
      : { ...record, subject: { title: row.subjectTitle, url: row.subjectUrl } };
  return row.workflow === null ? withSubject : { ...withSubject, workflow: row.workflow };
};

export const runSummaryFromRow = (
  row: Parameters<typeof runRecordFromRow>[0] & {
    readonly eventCount: number;
    readonly eventsPrunedAt: number | null;
  },
) => {
  const record = runRecordFromRow(row);
  return { ...record, eventCount: row.eventCount, eventsPrunedAtMillis: row.eventsPrunedAt };
};

export type RunRow = Parameters<typeof runRecordFromRow>[0];
export type RunSummaryRow = Parameters<typeof runSummaryFromRow>[0];

export interface RunEventRow {
  readonly seq: number;
  readonly type: string;
  readonly name: string | null;
  readonly data: string;
  readonly at: number;
}

export const decodeSummary = Schema.decodeUnknownEffect(RunSummarySchema);
export const decodeRunId = Schema.decodeUnknownEffect(RunIdSchema);
export const decodeEvent = Schema.decodeUnknownEffect(RunEventSchema);
export const decodeRun = Schema.decodeUnknownEffect(RunRecordSchema);
export const decodeSession = Schema.decodeUnknownEffect(SessionSchema);
export const decodeSessionId = Schema.decodeUnknownEffect(SessionId);
export const decodeRunPlan = Schema.decodeUnknownEffect(Schema.fromJsonString(RunPlanSchema));
export const encodeRunPlan = Schema.encodeEffect(Schema.fromJsonString(RunPlanSchema));
const fallbackAfterDecodeFailure = <B>(operation: string, rowId: string, fallback: B, cause: string) =>
  Effect.logWarning("run ledger stored row decode failed", { cause }).pipe(
    Effect.annotateLogs({ operation, rowId }),
    Effect.map(() => fallback),
  );

export const decodeOrElse = <A, E, R, B>(
  operation: string,
  rowId: string,
  decode: Effect.Effect<A, E, R>,
  fallback: B,
) =>
  decode.pipe(Effect.catch((error) => fallbackAfterDecodeFailure(operation, rowId, fallback, String(error))));

export const decodeAll = <I, A, E, R>(
  operation: string,
  decode: (value: I) => Effect.Effect<A, E, R>,
  rows: ReadonlyArray<{ readonly rowId: string; readonly value: I }>,
) =>
  Effect.forEach(
    rows,
    (row) =>
      decodeOrElse(
        operation,
        row.rowId,
        decode(row.value).pipe(Effect.map((value) => [value] as const)),
        [] as const,
      ),
    { concurrency: 1 },
  ).pipe(Effect.map((chunks) => chunks.flat()));
