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
import * as Option from "effect/Option";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import type { CoordinationError } from "../coordination";
import { DaemonEventBus } from "../daemon-event-bus";
import * as TriggerEligibility from "../trigger-observation-eligibility";
import type { TriggerAdmission } from "./trigger-observation-admission";
import * as TriggerAdmit from "./trigger-observation-admit";
import * as ConditionState from "./trigger-observation-condition-state";
import * as TriggerSourceFibers from "./trigger-observation-source-fibers";
import type { TriggerObservationStoreError } from "./trigger-observation-store";
import { layer as sweepReadPortLayer } from "./trigger-observation-sweep";
import {
  readSourcesNow,
  Recheck,
  startOverSources,
  type TriggerEventWithoutProse,
  TriggerSources,
} from "./trigger-source";

export interface TriggerObservationService {
  readonly eligible: Effect.Effect<ReadonlyArray<TriggerAdmission>>;
  readonly queue: Effect.Effect<
    SchedulerQueue,
    ControlStoreFailure | TriggerObservationStoreError | CoordinationError
  >;
  readonly recheck: (admission: TriggerAdmission) => Effect.Effect<Recheck, ControlStoreFailure>;
  readonly openReason: (admission: TriggerAdmission) => Effect.Effect<Option.Option<string>>;
  readonly recordRejection: (admission: TriggerAdmission, reason: string) => Effect.Effect<void>;
  readonly clearRejection: (admission: TriggerAdmission) => Effect.Effect<void>;
  readonly changes: Stream.Stream<void>;
  readonly health: Effect.Effect<ReadonlyArray<TriggerSourceHealth>>;
  readonly catalog: WorkflowCatalog["entries"];
  readonly refresh: Effect.Effect<void>;
  readonly startOver: <E, R>(
    item: WorkItemRef,
    deleteRecords: Effect.Effect<void, E, R>,
  ) => Effect.Effect<void, E, R>;
  readonly readNow: (items: ReadonlyArray<WorkItemRef>) => Effect.Effect<void>;
  readonly ended: (event: TriggerEventWithoutProse) => Effect.Effect<boolean>;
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
  const { admit, recheck, openReason, publishedSubscriptions } = yield* TriggerAdmit.make(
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

  const readNow = (items: ReadonlyArray<WorkItemRef>) =>
    Effect.forEach(items, (item) => readSourcesNow(sources, item), { concurrency: 1, discard: true });

  const startOver = Effect.fn("TriggerObservation.startOver")(function* <E, R>(
    item: WorkItemRef,
    deleteRecords: Effect.Effect<void, E, R>,
  ) {
    const key = keyOf(item);
    yield* conditionState.exclusive(
      deleteRecords.pipe(
        Effect.andThen(conditionState.startOver(key)),
        Effect.andThen(startOverSources(sources, key)),
      ),
    );
    yield* decisions.enqueue([key]);
    yield* readNow([item]);
  }, Effect.uninterruptible);

  return {
    eligible,
    queue,
    recheck,
    openReason,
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
    readNow,
    ended: (event) =>
      conditionEntries.has(event.entry) ? conditionState.ended(event) : Effect.succeed(false),
  } satisfies TriggerObservationService;
});

const unavailableObservation: TriggerObservationService = {
  eligible: Effect.succeed([]),
  queue: Effect.succeed({ queued: [], waiting: [] }),
  recheck: () => Effect.succeed(Recheck.Matches({ workContext: undefined, stackSelection: undefined })),
  openReason: () => Effect.succeedNone,
  recordRejection: () => Effect.void,
  clearRejection: () => Effect.void,
  changes: Stream.empty,
  health: Effect.succeed([]),
  catalog: [],
  refresh: Effect.void,
  startOver: (_item, deleteRecords) => deleteRecords,
  readNow: () => Effect.void,
  ended: () => Effect.succeed(false),
};

export const TriggerObservation = Context.Reference<TriggerObservationService>(
  "@cogwork/engine/triggers/trigger-observation/TriggerObservation",
  { defaultValue: () => unavailableObservation },
);

export const layer = Layer.effect(TriggerObservation, make).pipe(Layer.provide(sweepReadPortLayer));
