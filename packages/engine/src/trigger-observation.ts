import {
  type ControlStoreFailure,
  keyOf,
  type SchedulerQueue,
  type TriggerSourceHealth,
  type WorkflowCatalog,
  type WorkItemRef,
} from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import type { CoordinationError } from "./coordination";
import type { TriggerAdmission } from "./trigger-observation-admission";
import * as TriggerAdmit from "./trigger-observation-admit";
import { layer as assigneeGateLayer } from "./trigger-observation-assignees";
import * as ConditionState from "./trigger-observation-condition-state";
import * as TriggerEligibility from "./trigger-observation-eligibility";
import * as TriggerSourceFibers from "./trigger-observation-source-fibers";
import type { TriggerObservationStoreError } from "./trigger-observation-store";
import { layer as sweepReadPortLayer } from "./trigger-observation-sweep";
import { Recheck, TriggerSources } from "./trigger-source";

export interface TriggerObservationService {
  readonly eligible: Effect.Effect<ReadonlyArray<TriggerAdmission>>;
  readonly queue: Effect.Effect<
    SchedulerQueue,
    ControlStoreFailure | TriggerObservationStoreError | CoordinationError
  >;
  readonly recheck: (admission: TriggerAdmission) => Effect.Effect<Recheck, ControlStoreFailure>;
  readonly recordRejection: (admission: TriggerAdmission, reason: string) => Effect.Effect<void>;
  readonly clearRejection: (admission: TriggerAdmission) => Effect.Effect<void>;
  readonly changes: Stream.Stream<TriggerAdmission>;
  readonly health: Effect.Effect<ReadonlyArray<TriggerSourceHealth>>;
  readonly catalog: WorkflowCatalog["entries"];
  readonly refresh: Effect.Effect<void>;
  // Drops what Trigger observation and its sources hold in memory about the item, so the next read
  // of the item reports it as new. Start over calls it after it deletes the item's records.
  readonly startOver: (ref: WorkItemRef) => Effect.Effect<void>;
}

export const make = Effect.gen(function* () {
  const sources = yield* TriggerSources;
  const conditionEntries = new Set(
    sources.flatMap(({ entries }) =>
      entries.filter(({ triggerKind }) => triggerKind === "condition").map(({ key }) => key),
    ),
  );
  const changes = yield* PubSub.unbounded<TriggerAdmission>();
  const decisions = yield* TriggerEligibility.makeDecisionQueue;
  const conditionState = yield* ConditionState.make(decisions.enqueueChange);
  yield* ConditionState.withdrawUnclaimedRows(conditionEntries).pipe(
    Effect.catchCauseIf(
      (cause) => !Cause.hasInterruptsOnly(cause),
      (cause) => Effect.logError("unclaimed condition rows were not withdrawn", { cause }),
    ),
  );
  const { admit, recheck, publishedSubscriptions } = yield* TriggerAdmit.make(
    sources,
    conditionEntries,
    changes,
    conditionState,
  );
  const { health, refresh } = yield* TriggerSourceFibers.make(sources, conditionEntries, admit);
  const { eligible, queue, recordRejection, clearRejection } = yield* TriggerEligibility.make({
    sources,
    conditionEntries,
    conditionState,
    decisions,
    admitted: changes,
    publishedSubscriptions: publishedSubscriptions(),
  });

  const startOver = Effect.fn("TriggerObservation.startOver")(function* (ref: WorkItemRef) {
    const item = keyOf(ref);
    yield* conditionState.startOver(item);
    yield* Effect.forEach(sources, (source) => source.startOver?.(item) ?? Effect.void, {
      concurrency: 1,
      discard: true,
    });
    yield* decisions.enqueue([item]);
  });

  return {
    eligible,
    queue,
    recheck,
    recordRejection,
    clearRejection,
    changes: Stream.fromPubSub(changes),
    health: Effect.map(Ref.get(health), (current) => [...current.values()]),
    catalog: sources.flatMap(({ entries }) => entries),
    refresh: refresh(),
    startOver,
  } satisfies TriggerObservationService;
});

const unavailableObservation: TriggerObservationService = {
  eligible: Effect.succeed([]),
  queue: Effect.succeed({ queued: [], waiting: [] }),
  recheck: () => Effect.succeed(Recheck.Matches()),
  recordRejection: () => Effect.void,
  clearRejection: () => Effect.void,
  changes: Stream.empty,
  health: Effect.succeed([]),
  catalog: [],
  refresh: Effect.void,
  startOver: () => Effect.void,
};

export const TriggerObservation = Context.Reference<TriggerObservationService>(
  "@cogwork/engine/trigger-observation/TriggerObservation",
  { defaultValue: () => unavailableObservation },
);

export const layer = Layer.effect(TriggerObservation, make).pipe(
  Layer.provide(Layer.mergeAll(assigneeGateLayer, sweepReadPortLayer)),
);
