import {
  type ControlStoreFailure,
  type SchedulerQueue,
  type TriggerSourceHealth,
  type WorkflowCatalog,
  type WorkItemKey,
} from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import type { CoordinationError } from "./coordination";
import { DaemonEventBus } from "./daemon-event-bus";
import type { TriggerAdmission } from "./trigger-observation-admission";
import * as TriggerAdmit from "./trigger-observation-admit";
import { layer as assigneeGateLayer } from "./trigger-observation-assignees";
import * as ConditionState from "./trigger-observation-condition-state";
import * as TriggerEligibility from "./trigger-observation-eligibility";
import * as TriggerSourceFibers from "./trigger-observation-source-fibers";
import type { TriggerObservationStoreError } from "./trigger-observation-store";
import { layer as sweepReadPortLayer } from "./trigger-observation-sweep";
import { Recheck, startOverSources, TriggerSources } from "./trigger-source";

export interface TriggerObservationService {
  readonly eligible: Effect.Effect<ReadonlyArray<TriggerAdmission>>;
  readonly queue: Effect.Effect<
    SchedulerQueue,
    ControlStoreFailure | TriggerObservationStoreError | CoordinationError
  >;
  readonly recheck: (admission: TriggerAdmission) => Effect.Effect<Recheck, ControlStoreFailure>;
  readonly recordRejection: (admission: TriggerAdmission, reason: string) => Effect.Effect<void>;
  readonly clearRejection: (admission: TriggerAdmission) => Effect.Effect<void>;
  readonly changes: Stream.Stream<void>;
  readonly health: Effect.Effect<ReadonlyArray<TriggerSourceHealth>>;
  readonly catalog: WorkflowCatalog["entries"];
  readonly refresh: Effect.Effect<void>;
  readonly startOver: <E, R>(
    item: WorkItemKey,
    deleteRecords: Effect.Effect<void, E, R>,
  ) => Effect.Effect<void, E, R>;
}

export const make = Effect.gen(function* () {
  const sources = yield* TriggerSources;
  const bus = yield* DaemonEventBus;
  const conditionEntries = new Set(
    sources.flatMap(({ entries }) =>
      entries.filter(({ triggerKind }) => triggerKind === "condition").map(({ key }) => key),
    ),
  );
  const admitted = yield* PubSub.unbounded<TriggerAdmission>();
  const decided = yield* PubSub.sliding<void>(1);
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
    admitted,
    conditionState,
  );
  const { health, refresh } = yield* TriggerSourceFibers.make(sources, conditionEntries, admit);
  const { eligible, queue, recordRejection, clearRejection } = yield* TriggerEligibility.make({
    sources,
    conditionEntries,
    conditionState,
    decisions,
    decided: PubSub.publish(decided, undefined).pipe(Effect.asVoid),
    admitted,
    publishedSubscriptions: publishedSubscriptions(),
  });

  const startOver = Effect.fn("TriggerObservation.startOver")(function* <E, R>(
    item: WorkItemKey,
    deleteRecords: Effect.Effect<void, E, R>,
  ) {
    yield* conditionState.exclusive(
      deleteRecords.pipe(
        Effect.andThen(conditionState.startOver(item)),
        Effect.andThen(startOverSources(sources, item)),
      ),
    );
    yield* decisions.enqueue([item]);
  }, Effect.uninterruptible);

  return {
    eligible,
    queue,
    recheck,
    recordRejection,
    clearRejection,
    changes: Stream.merge(
      Stream.fromPubSub(decided),
      bus.events.pipe(Stream.filter(TriggerSourceFibers.subscriptionsChanged), Stream.as(undefined)),
    ),
    health: Effect.map(Ref.get(health), (current) => [...current.values()]),
    catalog: sources.flatMap(({ entries }) => entries),
    refresh: refresh(),
    startOver,
  } satisfies TriggerObservationService;
});

const unavailableObservation: TriggerObservationService = {
  eligible: Effect.succeed([]),
  queue: Effect.succeed({ queued: [], waiting: [] }),
  recheck: () => Effect.succeed(Recheck.Matches({ workContext: undefined, stackedOn: undefined })),
  recordRejection: () => Effect.void,
  clearRejection: () => Effect.void,
  changes: Stream.empty,
  health: Effect.succeed([]),
  catalog: [],
  refresh: Effect.void,
  startOver: (_item, deleteRecords) => deleteRecords,
};

export const TriggerObservation = Context.Reference<TriggerObservationService>(
  "@cogwork/engine/trigger-observation/TriggerObservation",
  { defaultValue: () => unavailableObservation },
);

export const layer = Layer.effect(TriggerObservation, make).pipe(
  Layer.provide(Layer.mergeAll(assigneeGateLayer, sweepReadPortLayer)),
);
