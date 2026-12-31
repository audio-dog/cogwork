import {
  type AttemptOutcome,
  AttemptRecord,
  type Cause,
  Claim,
  type Claim as ClaimType,
  type HandbackRecord as HandbackRecordType,
  type Lineage,
  type OperationKey,
  ParkReason,
  type ParkRecord,
  type SourceRevision,
  type StackedOn,
  type WorkflowId,
  type WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import type { StackedOnRecord } from "./source-control";
import type { StackSelection } from "./stack-selection";

export const defaultClaimant = "cogwork";
export const maxLineageHops = 25;
const maxConsecutiveFailures = 3;
const retryDelays = [Duration.minutes(1), Duration.minutes(2)];

export interface CoordinationLedger {
  readonly claim: ClaimType | null;
  readonly claims?: ReadonlyArray<ClaimType>;
  readonly latestClaimAtMillis?: number;
  readonly latestClaimOperation?: OperationKey;
  readonly attempts: ReadonlyArray<AttemptRecord>;
  readonly handbacks: ReadonlyArray<HandbackRecordType>;
  readonly parks: ReadonlyArray<ParkRecord>;
  readonly revision: SourceRevision | null;
  readonly stackedOn?: StackedOn | null;
  readonly stackedOnClosedAtMillis?: number | null;
}

export interface CoordinationCounters {
  readonly consecutiveFailures: number;
  readonly exhausted: boolean;
  readonly hop: number;
  readonly hopCapped: boolean;
}

export type CoordinationGate = Data.TaggedEnum<{
  Open: {};
  Claimed: { readonly claim: ClaimType };
  Quiet: {};
  Parked: { readonly reason: ParkReason };
  AwaitingRetry: { readonly retryAtMillis: number };
}>;
export const CoordinationGate = Data.taggedEnum<CoordinationGate>();

export interface CoordinationView {
  readonly claim: ClaimType | null;
  readonly claimedByUs: boolean;
  readonly barrierAtMillis: number;
  readonly handback: HandbackRecordType | null;
  readonly park: ParkRecord | null;
  readonly stackedOnPark: ParkRecord | null;
  readonly revision: SourceRevision | null;
  readonly stackedOn: StackedOn | null;
  readonly actedOn: (workflow: WorkflowId) => boolean;
  readonly counters: (key: OperationKey) => CoordinationCounters;
  readonly gate: (key: OperationKey, sourceRevision?: string) => CoordinationGate;
  readonly failedAttemptAtMillis: (key: OperationKey) => number | null;
}

const sameOperation = (left: OperationKey, right: OperationKey) =>
  left.workflow === right.workflow && left.operation === right.operation;

const retryAtFor = (failures: ReadonlyArray<AttemptRecord>) => {
  const delay = retryDelays[Math.min(failures.length, retryDelays.length) - 1];
  const lastFailure = failures.at(-1);
  return delay && lastFailure ? lastFailure.atMillis + Duration.toMillis(delay) : null;
};

const failureStateFor = (
  attempts: ReadonlyArray<AttemptRecord>,
  barrierAtMillis: number,
  key: OperationKey,
) => {
  const relevant = attempts.filter(
    (attempt) => attempt.atMillis > barrierAtMillis && sameOperation(attempt.operation, key),
  );
  const lastNonFailure = relevant.findLastIndex((attempt) => attempt.outcome !== "failed");
  const failures = relevant.slice(lastNonFailure + 1);
  const terminal =
    failures.length >= maxConsecutiveFailures || failures.some((attempt) => attempt.terminal === true);
  return {
    consecutiveFailures: failures.length,
    terminal,
    retryAtMillis: terminal ? null : retryAtFor(failures),
  };
};

const newestByTime = <A extends { readonly atMillis: number }>(records: ReadonlyArray<A>) =>
  records.reduce<A | null>(
    (latest, record) => (latest === null || record.atMillis > latest.atMillis ? record : latest),
    null,
  );

interface ClaimStamp {
  readonly atMillis: number;
  readonly operation: OperationKey;
}

const parkCoversOperation = (park: ParkRecord, operation: OperationKey) =>
  park.operation === undefined || sameOperation(park.operation, operation);

const claimClearsPark = (park: ParkRecord | null, claims: ReadonlyArray<ClaimStamp>) =>
  park !== null &&
  claims.some((claim) => claim.atMillis >= park.atMillis && parkCoversOperation(park, claim.operation));

const recordedClaimsOf = (ledger: CoordinationLedger) => {
  const { latestClaimAtMillis, latestClaimOperation } = ledger;
  const hasRecordedClaim = latestClaimAtMillis !== undefined && latestClaimOperation !== undefined;
  return hasRecordedClaim ? [{ atMillis: latestClaimAtMillis, operation: latestClaimOperation }] : [];
};

const claimStampsOf = (ledger: CoordinationLedger) => {
  const claims = ledger.claims?.map(({ claimedAtMillis, operation }) => ({
    atMillis: claimedAtMillis,
    operation,
  }));
  const activeClaims =
    ledger.claim === null
      ? []
      : [{ atMillis: ledger.claim.claimedAtMillis, operation: ledger.claim.operation }];
  return [...(claims ?? recordedClaimsOf(ledger)), ...activeClaims];
};

interface GateInput {
  readonly ledger: CoordinationLedger;
  readonly stackedOnPark: ParkRecord | null;
  readonly processedRevision: string | null;
  readonly park: ParkRecord | null;
  readonly counters: CoordinationCounters;
  readonly retryAtMillis: number | null;
  readonly nowMillis: number;
}

const revisionClearedParks = new Set<ParkReason["_tag"]>([
  "MissingOperation",
  "PlanRejected",
  "AwaitingApproval",
]);

const failureParks = new Set<ParkReason["_tag"]>(["Stuck", "Exhausted"]);

const gateRules: ReadonlyArray<(input: GateInput) => CoordinationGate | null> = [
  ({ ledger }) => (ledger.claim === null ? null : CoordinationGate.Claimed({ claim: ledger.claim })),
  ({ stackedOnPark }) =>
    stackedOnPark === null ? null : CoordinationGate.Parked({ reason: stackedOnPark.reason }),
  ({ ledger, processedRevision }) =>
    ledger.revision?.observed === processedRevision ? CoordinationGate.Quiet() : null,
  ({ park }) => (park === null ? null : CoordinationGate.Parked({ reason: park.reason })),
  ({ counters }) =>
    counters.hopCapped ? CoordinationGate.Parked({ reason: ParkReason.cases.HopCap.make({}) }) : null,
  ({ retryAtMillis, nowMillis }) =>
    retryAtMillis !== null && nowMillis < retryAtMillis
      ? CoordinationGate.AwaitingRetry({ retryAtMillis })
      : null,
];

const stackedOnParkOf = (ledger: CoordinationLedger) =>
  Option.all({
    stackedOn: Option.fromNullishOr(ledger.stackedOn),
    atMillis: Option.fromNullishOr(ledger.stackedOnClosedAtMillis),
  }).pipe(
    Option.map(({ stackedOn, atMillis }) => ({
      reason: ParkReason.cases.StackedOnClosed.make({ pullRequest: stackedOn.pullRequest }),
      atMillis,
    })),
    Option.getOrNull,
  );

export const fold = (ledger: CoordinationLedger, claimant: string, nowMillis: number): CoordinationView => {
  const stackedOnPark = stackedOnParkOf(ledger);
  const handback = newestByTime(ledger.handbacks);
  const barrierAtMillis = handback?.atMillis ?? 0;
  const activeParks = ledger.parks.filter((park) => park.atMillis > barrierAtMillis);
  const latestPark = newestByTime(activeParks);
  const claims = claimStampsOf(ledger);
  const park = claimClearsPark(latestPark, claims) ? null : latestPark;
  const countersAfter = (key: OperationKey, afterMillis: number): CoordinationCounters => {
    const claimAfterBarrier =
      ledger.claim && ledger.claim.claimedAtMillis > afterMillis ? ledger.claim : null;
    const attemptsAfterBarrier = ledger.attempts.filter((attempt) => attempt.atMillis > afterMillis);
    const hop = claimAfterBarrier?.lineage.hop ?? newestByTime(attemptsAfterBarrier)?.lineage.hop ?? 0;
    const { consecutiveFailures, terminal } = failureStateFor(ledger.attempts, afterMillis, key);
    return {
      consecutiveFailures,
      exhausted: terminal,
      hop,
      hopCapped: hop >= maxLineageHops,
    };
  };
  const counters = (key: OperationKey) => countersAfter(key, barrierAtMillis);
  const holdingPark = (key: OperationKey, revisionMovedPast: (candidate: ParkRecord) => boolean) => {
    const clearedByRevision = (candidate: ParkRecord) =>
      revisionMovedPast(candidate) && revisionClearedParks.has(candidate.reason._tag);
    const matchingPark = newestByTime(
      activeParks.filter((candidate) => parkCoversOperation(candidate, key) && !clearedByRevision(candidate)),
    );
    return claimClearsPark(matchingPark, claims) ? null : matchingPark;
  };
  const failedAttemptAtMillis = (key: OperationKey) => {
    const held = holdingPark(key, () => false);
    const releasesOnlyThisFailure = activeParks.every(
      (candidate) =>
        claimClearsPark(candidate, claims) ||
        (candidate.operation !== undefined &&
          sameOperation(candidate.operation, key) &&
          failureParks.has(candidate.reason._tag)),
    );
    if (held === null || !releasesOnlyThisFailure) return Option.none<number>();
    const failures = ledger.attempts.filter(
      (attempt) => attempt.outcome === "failed" && sameOperation(attempt.operation, key),
    );
    return Option.some(newestByTime(failures)?.atMillis ?? held.atMillis);
  };
  const gate = (key: OperationKey, sourceRevision?: string): CoordinationGate => {
    const processedRevision = ledger.revision?.processed[key.workflow] ?? null;
    const hasProcessedRevision = processedRevision !== null;
    const revisionMovedPast = (candidate: ParkRecord) =>
      sourceRevision !== undefined &&
      (hasProcessedRevision
        ? sourceRevision !== processedRevision
        : Predicate.isTagged(candidate.reason, "AwaitingApproval") &&
          sourceRevision !== candidate.reason.revision);
    const isNewSourceRevision =
      sourceRevision !== undefined &&
      (hasProcessedRevision ? sourceRevision !== processedRevision : activeParks.some(revisionMovedPast));
    const input = {
      ledger,
      stackedOnPark,
      processedRevision,
      park: holdingPark(key, revisionMovedPast),
      counters: isNewSourceRevision
        ? { consecutiveFailures: 0, exhausted: false, hop: 0, hopCapped: false }
        : countersAfter(key, barrierAtMillis),
      retryAtMillis: failureStateFor(ledger.attempts, barrierAtMillis, key).retryAtMillis,
      nowMillis,
    };
    return (
      gateRules
        .values()
        .map((rule) => rule(input))
        .find((gate) => gate !== null) ?? CoordinationGate.Open()
    );
  };
  return {
    claim: ledger.claim,
    claimedByUs: ledger.claim?.by === claimant,
    barrierAtMillis,
    handback,
    park,
    stackedOnPark,
    revision: ledger.revision,
    stackedOn: ledger.stackedOn ?? null,
    actedOn: (workflow) =>
      ledger.attempts.some(
        (attempt) => attempt.operation.workflow === workflow && attempt.outcome === "succeeded",
      ),
    counters,
    gate,
    failedAttemptAtMillis: (key) => Option.getOrNull(failedAttemptAtMillis(key)),
  };
};

export class CoordinationError extends Schema.TaggedError<
  CoordinationError,
  { readonly brand: unique symbol }
>()("CoordinationError", {
  reason: Schema.Literals(["unavailable", "refused", "claim-held", "stale-claim", "not-this-authority"]),
  retryable: Schema.Boolean,
  message: Schema.String,
}) {}

interface ClaimInput {
  readonly operation: OperationKey;
  readonly lineage: Lineage;
  readonly stackSelection?: StackSelection;
}

export interface ActiveClaim {
  readonly item: WorkItemRef;
  readonly claim: ClaimType;
}

interface CoordinationAuthority {
  readonly read: (ref: WorkItemRef) => Effect.Effect<CoordinationLedger, CoordinationError>;
  readonly stackedOnIn: (
    workspace: WorkspaceId,
  ) => Effect.Effect<ReadonlyArray<StackedOnRecord>, CoordinationError>;
  readonly activeClaimsBy: (claimant: string) => Effect.Effect<ReadonlyArray<ActiveClaim>, CoordinationError>;
  readonly claim: (
    ref: WorkItemRef,
    claim: ClaimType,
    stackSelection?: StackSelection,
  ) => Effect.Effect<void, CoordinationError>;
  readonly release: (ref: WorkItemRef, claim: ClaimType) => Effect.Effect<void, CoordinationError>;
  readonly recordAttempt: (
    ref: WorkItemRef,
    attempt: AttemptRecord,
    reason?: string,
  ) => Effect.Effect<void, CoordinationError>;
  readonly park: (ref: WorkItemRef, park: ParkRecord) => Effect.Effect<void, CoordinationError>;
  readonly handBack: (ref: WorkItemRef, record: HandbackRecordType) => Effect.Effect<void, CoordinationError>;
  readonly observe: (
    ref: WorkItemRef,
    revision: string,
    cause: Cause,
  ) => Effect.Effect<"moved" | "redelivered", CoordinationError>;
  readonly startOver: (ref: WorkItemRef) => Effect.Effect<void, CoordinationError>;
  readonly recordStackedOnClosed: (
    ref: WorkItemRef,
    pullRequest: number,
    atMillis: number,
  ) => Effect.Effect<StackedOnClosedOutcome, CoordinationError>;
  readonly clearStackedOnClosed: (
    ref: WorkItemRef,
    pullRequest: number,
  ) => Effect.Effect<StackedOnClosedOutcome, CoordinationError>;
  readonly recordStackedOnMerged: (
    ref: WorkItemRef,
    pullRequest: number,
    mergedAtMillis: number,
  ) => Effect.Effect<void, CoordinationError>;
}

export type StackedOnClosedOutcome = "changed" | "unchanged";

export interface CoordinationService {
  readonly fold: typeof fold;
  readonly read: (ref: WorkItemRef) => Effect.Effect<CoordinationView, CoordinationError>;
  readonly stackedOnIn: (
    workspace: WorkspaceId,
  ) => Effect.Effect<ReadonlyArray<StackedOnRecord>, CoordinationError>;
  readonly activeClaimsByUs: Effect.Effect<ReadonlyArray<ActiveClaim>, CoordinationError>;
  readonly claim: (ref: WorkItemRef, input: ClaimInput) => Effect.Effect<ClaimType, CoordinationError>;
  readonly release: (ref: WorkItemRef, claim: ClaimType) => Effect.Effect<void, CoordinationError>;
  readonly recordAttempt: (
    ref: WorkItemRef,
    input: {
      readonly operation: OperationKey;
      readonly outcome: AttemptOutcome;
      readonly lineage: Lineage;
      readonly reason?: string;
      readonly atMillis?: number | undefined;
    },
  ) => Effect.Effect<CoordinationView, CoordinationError>;
  readonly park: (
    ref: WorkItemRef,
    reason: ParkReason,
    operation?: OperationKey,
  ) => Effect.Effect<CoordinationView, CoordinationError>;
  readonly handBack: (
    ref: WorkItemRef,
    input: { readonly by: string; readonly note?: string },
  ) => Effect.Effect<CoordinationView, CoordinationError>;
  readonly observe: (
    ref: WorkItemRef,
    revision: string,
    cause: Cause,
  ) => Effect.Effect<"moved" | "redelivered", CoordinationError>;
  // Takes no Control store write gate: Start over holds the gate, and one transaction, around this
  // and the item's other deletes. A gate taken here waits for itself.
  readonly startOver: (ref: WorkItemRef) => Effect.Effect<void, CoordinationError>;
  readonly recordStackedOnClosed: (
    ref: WorkItemRef,
    pullRequest: number,
  ) => Effect.Effect<StackedOnClosedOutcome, CoordinationError>;
  readonly clearStackedOnClosed: (
    ref: WorkItemRef,
    pullRequest: number,
  ) => Effect.Effect<StackedOnClosedOutcome, CoordinationError>;
  readonly recordStackedOnMerged: (
    ref: WorkItemRef,
    pullRequest: number,
    mergedAtMillis: number,
  ) => Effect.Effect<void, CoordinationError>;
}

type AuthorityByTag = { [Tag in WorkItemRef["_tag"]]: CoordinationAuthority };

export const makeCoordination = (
  tracker: CoordinationAuthority,
  control: CoordinationAuthority,
  claimant = defaultClaimant,
): CoordinationService => {
  const authorities = {
    Issue: tracker,
    PullRequest: control,
    GranolaNote: control,
    SlackMessage: control,
    SlackConversation: control,
    ScheduleInstant: control,
    FanOutChild: control,
  } satisfies AuthorityByTag;
  const authority = (ref: WorkItemRef) => authorities[ref._tag];
  const read = (ref: WorkItemRef) =>
    Effect.all([authority(ref).read(ref), Clock.currentTimeMillis], { concurrency: 1 }).pipe(
      Effect.map(([ledger, nowMillis]) => fold(ledger, claimant, nowMillis)),
    );
  const claim = Effect.fn("Coordination.claim")(function* (
    ref: WorkItemRef,
    { stackSelection, ...input }: ClaimInput,
  ) {
    const claimedAtMillis = yield* Clock.currentTimeMillis;
    const record = Claim.make({ ...input, by: claimant, claimedAtMillis });
    yield* authority(ref).claim(ref, record, stackSelection);
    return record;
  });
  const recordAttempt = Effect.fn("Coordination.recordAttempt")(function* (
    ref: WorkItemRef,
    input: {
      readonly operation: OperationKey;
      readonly outcome: AttemptOutcome;
      readonly lineage: Lineage;
      readonly reason?: string;
      readonly atMillis?: number | undefined;
    },
  ) {
    const atMillis = input.atMillis ?? (yield* Clock.currentTimeMillis);
    const attempt = AttemptRecord.make({
      operation: input.operation,
      outcome: input.outcome,
      lineage: input.lineage,
      atMillis,
    });
    yield* authority(ref).recordAttempt(ref, attempt, input.reason);
    return yield* read(ref);
  });
  const park = Effect.fn("Coordination.park")(function* (
    ref: WorkItemRef,
    reason: ParkReason,
    operation?: OperationKey,
  ) {
    yield* authority(ref).park(ref, {
      reason,
      operation,
      atMillis: yield* Clock.currentTimeMillis,
    });
    return yield* read(ref);
  });
  const handBack = Effect.fn("Coordination.handBack")(function* (
    ref: WorkItemRef,
    input: { readonly by: string; readonly note?: string },
  ) {
    yield* authority(ref).handBack(ref, {
      by: input.by,
      note: input.note ?? null,
      atMillis: yield* Clock.currentTimeMillis,
    });
    return yield* read(ref);
  });
  return {
    fold,
    read,
    stackedOnIn: (workspace) => control.stackedOnIn(workspace),
    activeClaimsByUs: control.activeClaimsBy(claimant),
    claim,
    release: (ref, record) => authority(ref).release(ref, record),
    recordAttempt,
    park,
    handBack,
    observe: (ref, revision, cause) => authority(ref).observe(ref, revision, cause),
    startOver: (ref) => authority(ref).startOver(ref),
    recordStackedOnClosed: (ref, pullRequest) =>
      Effect.flatMap(Clock.currentTimeMillis, (atMillis) =>
        authority(ref).recordStackedOnClosed(ref, pullRequest, atMillis),
      ),
    clearStackedOnClosed: (ref, pullRequest) => authority(ref).clearStackedOnClosed(ref, pullRequest),
    recordStackedOnMerged: (ref, pullRequest, mergedAtMillis) =>
      authority(ref).recordStackedOnMerged(ref, pullRequest, mergedAtMillis),
  };
};

const unavailableAuthority = (error: CoordinationError): CoordinationAuthority => ({
  read: () => Effect.fail(error),
  stackedOnIn: () => Effect.fail(error),
  activeClaimsBy: () => Effect.fail(error),
  claim: () => Effect.fail(error),
  release: () => Effect.fail(error),
  recordAttempt: () => Effect.fail(error),
  park: () => Effect.fail(error),
  handBack: () => Effect.fail(error),
  observe: () => Effect.fail(error),
  startOver: () => Effect.fail(error),
  recordStackedOnClosed: () => Effect.fail(error),
  clearStackedOnClosed: () => Effect.fail(error),
  recordStackedOnMerged: () => Effect.fail(error),
});

export const coordinationFromAuthority = <R>(
  authority: Effect.Effect<CoordinationAuthority, CoordinationError, R>,
) =>
  Effect.match(authority, {
    onFailure: (error) => {
      const unavailable = unavailableAuthority(error);
      return makeCoordination(unavailable, unavailable);
    },
    onSuccess: (control) => makeCoordination(control, control),
  });

export class Coordination extends Context.Service<Coordination, CoordinationService>()(
  "@cogwork/engine/coordination",
) {}
