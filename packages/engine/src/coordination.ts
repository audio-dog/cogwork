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
  type WorkflowId,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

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
  readonly revision: SourceRevision | null;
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

const claimClearsPark = (park: ParkRecord | null, claims: ReadonlyArray<ClaimStamp>) =>
  park !== null &&
  claims.some((claim) => {
    const claimMatchesOperation =
      park.operation === undefined || sameOperation(park.operation, claim.operation);
    return claim.atMillis >= park.atMillis && claimMatchesOperation;
  });

const recordedClaimOf = (ledger: CoordinationLedger) => {
  const { latestClaimAtMillis, latestClaimOperation } = ledger;
  const hasRecordedClaim = latestClaimAtMillis !== undefined && latestClaimOperation !== undefined;
  if (!hasRecordedClaim) return null;
  return { atMillis: latestClaimAtMillis, operation: latestClaimOperation };
};

const claimStampsOf = (ledger: CoordinationLedger) => {
  const claims = ledger.claims?.map(({ claimedAtMillis, operation }) => ({
    atMillis: claimedAtMillis,
    operation,
  }));
  const recordedClaim = recordedClaimOf(ledger);
  const legacyClaims = recordedClaim === null ? [] : [recordedClaim];
  const activeClaims =
    ledger.claim === null
      ? []
      : [{ atMillis: ledger.claim.claimedAtMillis, operation: ledger.claim.operation }];
  return [...(claims ?? legacyClaims), ...activeClaims];
};

interface GateInput {
  readonly ledger: CoordinationLedger;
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

const gateRules = [
  {
    when: ({ ledger }: GateInput) => ledger.claim !== null,
    resolve: ({ ledger }: GateInput) => CoordinationGate.Claimed({ claim: ledger.claim as ClaimType }),
  },
  {
    when: ({ ledger, processedRevision }: GateInput) => ledger.revision?.observed === processedRevision,
    resolve: () => CoordinationGate.Quiet(),
  },
  {
    when: ({ park }: GateInput) => park !== null,
    resolve: ({ park }: GateInput) => CoordinationGate.Parked({ reason: (park as ParkRecord).reason }),
  },
  {
    when: ({ counters }: GateInput) => counters.hopCapped,
    resolve: () => CoordinationGate.Parked({ reason: ParkReason.cases.HopCap.make({}) }),
  },
  {
    when: ({ retryAtMillis, nowMillis }: GateInput) => retryAtMillis !== null && nowMillis < retryAtMillis,
    resolve: ({ retryAtMillis }: GateInput) =>
      CoordinationGate.AwaitingRetry({ retryAtMillis: retryAtMillis as number }),
  },
] as const;

export const fold = (ledger: CoordinationLedger, claimant: string, nowMillis: number): CoordinationView => {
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
    const matchingPark = newestByTime(
      activeParks.filter((candidate) => {
        const matchesOperation = candidate.operation === undefined || sameOperation(candidate.operation, key);
        const clearedByRevision =
          revisionMovedPast(candidate) && revisionClearedParks.has(candidate.reason._tag);
        return matchesOperation && !clearedByRevision;
      }),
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
    if (held === null || !releasesOnlyThisFailure) return null;
    const failures = ledger.attempts.filter(
      (attempt) => attempt.outcome === "failed" && sameOperation(attempt.operation, key),
    );
    return newestByTime(failures)?.atMillis ?? held.atMillis;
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
      processedRevision,
      park: holdingPark(key, revisionMovedPast),
      counters: isNewSourceRevision
        ? { consecutiveFailures: 0, exhausted: false, hop: 0, hopCapped: false }
        : countersAfter(key, barrierAtMillis),
      retryAtMillis: failureStateFor(ledger.attempts, barrierAtMillis, key).retryAtMillis,
      nowMillis,
    };
    return gateRules.find(({ when }) => when(input))?.resolve(input) ?? CoordinationGate.Open();
  };
  return {
    claim: ledger.claim,
    claimedByUs: ledger.claim?.by === claimant,
    barrierAtMillis,
    handback,
    park,
    revision: ledger.revision,
    actedOn: (workflow) =>
      ledger.attempts.some(
        (attempt) => attempt.operation.workflow === workflow && attempt.outcome === "succeeded",
      ),
    counters,
    gate,
    failedAttemptAtMillis,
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

interface CoordinationAuthority {
  readonly read: (ref: WorkItemRef) => Effect.Effect<CoordinationLedger, CoordinationError>;
  readonly claim: (ref: WorkItemRef, claim: ClaimType) => Effect.Effect<void, CoordinationError>;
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
}

export interface CoordinationService {
  readonly fold: typeof fold;
  readonly read: (ref: WorkItemRef) => Effect.Effect<CoordinationView, CoordinationError>;
  readonly claim: (
    ref: WorkItemRef,
    input: { readonly operation: OperationKey; readonly lineage: Lineage },
  ) => Effect.Effect<ClaimType, CoordinationError>;
  readonly release: (ref: WorkItemRef, claim: ClaimType) => Effect.Effect<void, CoordinationError>;
  readonly recordAttempt: (
    ref: WorkItemRef,
    input: {
      readonly operation: OperationKey;
      readonly outcome: AttemptOutcome;
      readonly lineage: Lineage;
      readonly reason?: string;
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
    input: { readonly operation: OperationKey; readonly lineage: Lineage },
  ) {
    const claimedAtMillis = yield* Clock.currentTimeMillis;
    const record = Claim.make({ ...input, by: claimant, claimedAtMillis });
    yield* authority(ref).claim(ref, record);
    return record;
  });
  const recordAttempt = Effect.fn("Coordination.recordAttempt")(function* (
    ref: WorkItemRef,
    input: {
      readonly operation: OperationKey;
      readonly outcome: AttemptOutcome;
      readonly lineage: Lineage;
      readonly reason?: string;
    },
  ) {
    const atMillis = yield* Clock.currentTimeMillis;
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
      ...(operation ? { operation } : {}),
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
    claim,
    release: (ref, record) => authority(ref).release(ref, record),
    recordAttempt,
    park,
    handBack,
    observe: (ref, revision, cause) => authority(ref).observe(ref, revision, cause),
  };
};

const unavailableAuthority = (error: CoordinationError): CoordinationAuthority => ({
  read: () => Effect.fail(error),
  claim: () => Effect.fail(error),
  release: () => Effect.fail(error),
  recordAttempt: () => Effect.fail(error),
  park: () => Effect.fail(error),
  handBack: () => Effect.fail(error),
  observe: () => Effect.fail(error),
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

export const layer = (service: CoordinationService) => Layer.succeed(Coordination, service);
