import {
  AttemptOutcome,
  type Claim,
  ParkReason,
  refOfKey,
  StackedOn,
  TrimmedNonEmptyString,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import type * as SqlConnection from "effect/sql/SqlConnection";

import type { StackedOnRecord } from "./source-control";

export const StoredClaimEvent = Schema.Struct({
  sequence: Schema.Finite,
  action: Schema.Literals(["claim", "release"]),
  by: Schema.NullOr(Schema.String),
  claimedAtMillis: Schema.NullOr(Schema.Finite),
  workflow: Schema.NullOr(Schema.String),
  operation: Schema.NullOr(Schema.String),
  lineageRoot: Schema.NullOr(Schema.String),
  lineageParent: Schema.NullOr(Schema.String),
  lineageHop: Schema.NullOr(Schema.Finite),
});
export type StoredClaimEvent = typeof StoredClaimEvent.Type;
export const StoredActiveClaimEvent = Schema.Struct({ ...StoredClaimEvent.fields, workItem: Schema.String });

export interface DecodedClaimEvent {
  readonly event: StoredClaimEvent;
  readonly claim: Claim | null;
}

export const StoredAttempt = Schema.Struct({
  workflow: Schema.String,
  operation: Schema.String,
  outcome: AttemptOutcome,
  atMillis: Schema.Finite,
  lineageRoot: Schema.String,
  lineageParent: Schema.NullOr(Schema.String),
  lineageHop: Schema.Finite,
});

export const StoredHandback = Schema.Struct({
  by: Schema.String,
  atMillis: Schema.Finite,
  note: Schema.NullOr(Schema.String),
});

export const StoredPark = Schema.Struct({
  reason: Schema.String,
  workflow: Schema.NullOr(Schema.String),
  operation: Schema.NullOr(Schema.String),
  atMillis: Schema.Finite,
});

export const StoredObservedRevision = Schema.Struct({ observed: TrimmedNonEmptyString });
export const StoredProcessedRevisions = Schema.Array(
  Schema.Struct({ workflow: Schema.String, revision: TrimmedNonEmptyString }),
);
export const ParkReasonJson = Schema.fromJsonString(ParkReason);
export const StoredStackedOn = Schema.Struct({
  workItem: Schema.String,
  stackedOn: StackedOn,
  closedAtMillis: Schema.NullOr(Schema.Finite),
  mergedAtMillis: Schema.NullOr(Schema.Finite),
});
export const StoredStackedOnRow = Schema.Struct({
  ...StackedOn.fields,
  closedAtMillis: Schema.NullOr(Schema.Finite),
});

export const stackedOnRecordIn =
  (workspace: WorkspaceId) =>
  ({ workItem, stackedOn, closedAtMillis, mergedAtMillis }: typeof StoredStackedOn.Type) =>
    Option.fromNullOr(refOfKey(workItem)).pipe(
      Option.filter(WorkItemRef.guards.Issue),
      Option.filter((item) => item.workspace === workspace),
      Option.map((item): StackedOnRecord => ({ item, stackedOn, closedAtMillis, mergedAtMillis })),
    );

export const storedParkInput = (row: typeof StoredPark.Type, reason: ParkReason) =>
  row.workflow === null && row.operation === null
    ? { reason, atMillis: row.atMillis }
    : { reason, operation: { workflow: row.workflow, operation: row.operation }, atMillis: row.atMillis };

export const rowDecoder = () => {
  const reported = new Set<string>();

  const decoded = Effect.fn("ControlStoreCoordination.decoded")(function* <A>(
    kind: string,
    result: Result.Result<A, unknown>,
  ) {
    if (Result.isSuccess(result)) return Option.some(result.success);
    if (!reported.has(kind))
      yield* Effect.logError("invalid persisted coordination record dropped", { kind });
    reported.add(kind);
    return Option.none<A>();
  });

  const thenDecoded = <A, B>(next: (value: A) => Effect.Effect<Option.Option<B>>) =>
    Effect.flatMap((value: Option.Option<A>) =>
      Option.match(value, { onNone: () => Effect.succeedNone, onSome: next }),
    );

  const decodedRows = <B>(
    rows: ReadonlyArray<SqlConnection.Row>,
    decodeRow: (row: SqlConnection.Row) => Effect.Effect<Option.Option<B>>,
  ) => Effect.forEach(rows, decodeRow, { concurrency: 1 }).pipe(Effect.map(Arr.getSomes));

  return { decoded, thenDecoded, decodedRows };
};

export type RowDecoder = ReturnType<typeof rowDecoder>;
