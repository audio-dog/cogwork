import {
  AttemptOutcome,
  type Claim,
  isTrackerItem,
  ParkReason,
  refOfKey,
  StackedOn,
  TrimmedNonEmptyString,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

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
});
export const StoredStackedOnRow = Schema.Struct({
  ...StackedOn.fields,
  closedAtMillis: Schema.NullOr(Schema.Finite),
});

export const stackedOnRecordIn =
  (workspace: WorkspaceId) =>
  ({ workItem, stackedOn, closedAtMillis }: typeof StoredStackedOn.Type) =>
    Option.fromNullOr(refOfKey(workItem)).pipe(
      Option.filter(isTrackerItem),
      Option.filter((item) => item.workspace === workspace),
      Option.map((item): StackedOnRecord => ({ item, stackedOn, closedAtMillis })),
    );

export const storedParkInput = (row: typeof StoredPark.Type, reason: ParkReason) =>
  row.workflow === null && row.operation === null
    ? { reason, atMillis: row.atMillis }
    : { reason, operation: { workflow: row.workflow, operation: row.operation }, atMillis: row.atMillis };
