import {
  keyOf,
  type WaitingItem,
  type WorkflowCatalogKey,
  type WorkflowId,
  type WorkItemKey,
  WorkItemRef,
} from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import * as Metric from "effect/Metric";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as PubSub from "effect/PubSub";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";

import { Coordination, type CoordinationGate, type CoordinationView, defaultClaimant } from "./coordination";
import { CoordinationWrites } from "./coordination-writes";
import { providerPollInterval } from "./provider-trigger-source";
import {
  admissionIsOlder,
  admissionKey,
  admittedLineage,
  oldestRevisionAdmissions,
  queuedItemOf,
  queueEntryOf,
  revisionAdvancedParks,
  sameSubscription,
  type TriggerAdmission,
  queuedAdmissionOrder,
} from "./trigger-observation-admission";
import {
  type ConditionState,
  decisionOf,
  isConditionMatchRow,
  without,
} from "./trigger-observation-condition-state";
import { TriggerObservationStore } from "./trigger-observation-store";
import { failingFilterReasons, fingerprintOf } from "./trigger-observation-subscriptions";
import type { TriggerEvent, TriggerSource, TriggerSubscription } from "./trigger-source";
import { Workflows } from "./workflow";
import { operationKeyOf } from "./workflow-run-admission";

const changeToReadyDuration = Metric.timer("cogwork_trigger_observation_change_to_ready_duration", {
  description: "Time from a Condition state change or a Trigger event to its Work item becoming ready.",
});

export type Verdict = Data.TaggedEnum<{
  Ready: { readonly admission: TriggerAdmission; readonly actedOn: boolean };
  Waiting: { readonly admission: TriggerAdmission; readonly reason: string; readonly readAtMillis: number };
  Done: { readonly admission: TriggerAdmission; readonly gate: CoordinationGate };
  NotMatching: { readonly admission: TriggerAdmission };
}>;
export const Verdict = Data.taggedEnum<Verdict>();

export interface ItemFacts {
  readonly stored: ReadonlyArray<TriggerAdmission>;
  readonly conditions: ReadonlyArray<TriggerEvent>;
  readonly subscriptions: ReadonlyArray<TriggerSubscription>;
  readonly enabled: ReadonlySet<WorkflowId>;
  readonly view: CoordinationView;
  readonly readAtMillis: number;
}

interface DecisionContext {
  readonly conditionEntries: ReadonlySet<WorkflowCatalogKey>;
  readonly filterNames: ReadonlyMap<WorkflowCatalogKey, string>;
}

const heldOperationOf = (admission: TriggerAdmission) =>
  operationKeyOf(admission, admission.subscription.operation);

const olderFirst = (left: TriggerAdmission, right: TriggerAdmission) =>
  admissionIsOlder(left, right) ? -1 : 1;

const earliestOf = (times: ReadonlyArray<number | null | undefined>) => {
  const known = times.filter(Predicate.isNumber);
  return known.length === 0 ? null : Math.min(...known);
};

const withConditionMatches = (
  stored: ReadonlyArray<TriggerAdmission>,
  conditionMatches: ReadonlyArray<TriggerAdmission>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
) => {
  const kept = stored.filter((admission) => !isConditionMatchRow(conditionEntries)(admission));
  const keptKeys = new Set(kept.map(admissionKey));
  return [...kept, ...conditionMatches.filter((match) => !keptKeys.has(admissionKey(match)))];
};

const failedHoldOf = (view: CoordinationView) => (admission: TriggerAdmission) => {
  const failedAtMillis = view.failedAttemptAtMillis(heldOperationOf(admission));
  return failedAtMillis === null ? [] : [{ admission, failedAtMillis }];
};

const followUpOf = (pending: ReadonlyArray<TriggerAdmission>, view: CoordinationView) => {
  const held = pending
    .filter(({ event }) => WorkItemRef.isAnyOf(["PullRequest"])(event.key))
    .flatMap(failedHoldOf(view));
  const handBack = held.some(({ admission, failedAtMillis }) => admission.event.atMillis > failedAtMillis);
  const superseded = held
    .map(({ admission }) => admission)
    .toSorted(olderFirst)
    .slice(0, -1);
  return { handBack, superseded };
};

const advancedPast = (
  pending: ReadonlyArray<TriggerAdmission>,
  admission: TriggerAdmission,
  view: CoordinationView,
) => {
  const canAdvance = view.park !== null && revisionAdvancedParks.has(view.park.reason._tag);
  const next = canAdvance
    ? pending
        .filter((candidate) => sameSubscription(candidate, admission))
        .filter((candidate) => admissionIsOlder(admission, candidate))
        .toSorted(olderFirst)
        .at(0)
    : undefined;
  if (next === undefined) return { admission, superseded: [] };
  return { admission: next, superseded: [admission] };
};

interface VerdictInput {
  readonly admission: TriggerAdmission;
  readonly facts: ItemFacts;
  readonly gate: CoordinationGate;
  readonly reasons: ReadonlyArray<string>;
}

const verdictRules: ReadonlyArray<(input: VerdictInput) => Verdict | null> = [
  ({ admission, facts }) =>
    facts.enabled.has(admission.subscription.workflow) ? null : Verdict.NotMatching({ admission }),
  ({ admission, facts, gate }) =>
    facts.view.revision?.processed[admission.subscription.workflow] === admission.event.revision ||
    !Predicate.isTagged(gate, "Open")
      ? Verdict.Done({ admission, gate })
      : null,
  ({ admission, facts, reasons }) =>
    reasons.length === 0
      ? null
      : Verdict.Waiting({ admission, reason: reasons.join(", "), readAtMillis: facts.readAtMillis }),
];

const verdictOf =
  (facts: ItemFacts, filterNames: DecisionContext["filterNames"]) => (admission: TriggerAdmission) => {
    const input = {
      admission,
      facts,
      gate: facts.view.gate(heldOperationOf(admission), admission.event.revision),
      reasons: failingFilterReasons(admission.subscription, admission.event, filterNames),
    };
    return (
      verdictRules
        .values()
        .map((rule) => rule(input))
        .find(Predicate.isNotNull) ??
      Verdict.Ready({ admission, actedOn: facts.view.actedOn(admission.subscription.workflow) })
    );
  };

export const decideItem = (facts: ItemFacts, { conditionEntries, filterNames }: DecisionContext) => {
  const conditions = facts.conditions.map((event) => decisionOf(facts.subscriptions, event, facts.view));
  const matches = conditions.flatMap(({ event, unprocessed }) =>
    unprocessed.map(
      (subscription) => ({ event, subscription, lineage: admittedLineage(event) }) satisfies TriggerAdmission,
    ),
  );
  const pending = withConditionMatches(facts.stored, matches, conditionEntries);
  const advanced = oldestRevisionAdmissions(pending).map((admission) =>
    advancedPast(pending, admission, facts.view),
  );
  const verdicts = advanced.map(({ admission }) => verdictOf(facts, filterNames)(admission));
  return {
    conditions,
    verdicts,
    followUp: followUpOf(pending, facts.view),
    withdrawn: [
      ...advanced.flatMap(({ superseded }) => superseded),
      ...verdicts.filter(Verdict.$is("NotMatching")).map(({ admission }) => admission),
    ],
  };
};

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));
const rowsFingerprint = (rows: ReadonlyArray<TriggerAdmission>) => Option.getOrThrow(encodeJson(rows));
const noRows = rowsFingerprint([]);

const hasReady = (verdicts: ReadonlyArray<Verdict>) => verdicts.some(Verdict.$is("Ready"));

const retryAtOf = (verdicts: ReadonlyArray<Verdict>) =>
  earliestOf(
    verdicts.flatMap((verdict) =>
      Verdict.$is("Done")(verdict) && Predicate.isTagged(verdict.gate, "AwaitingRetry")
        ? [verdict.gate.retryAtMillis]
        : [],
    ),
  );

const readyOf = (verdicts: ReadonlyArray<Verdict>) =>
  verdicts
    .filter(Verdict.$is("Ready"))
    .toSorted(queuedAdmissionOrder)
    .map(({ admission }) => admission);

const liveRejectionsOf = (current: ReadonlyMap<string, string>, live: ReadonlySet<string>) =>
  new Map([...current].filter(([key]) => live.has(key)));

const waitingItemOf = (admission: TriggerAdmission, reason: string) => {
  const entry = queueEntryOf(admission);
  return { ...entry, reason } satisfies WaitingItem;
};

const queueOf = (verdicts: ReadonlyArray<Verdict>, rejected: ReadonlyMap<string, string>) => {
  const ready = readyOf(verdicts);
  const reasonOf = (admission: TriggerAdmission) => rejected.get(admissionKey(admission));
  const heldOf = (admission: TriggerAdmission) => {
    const reason = reasonOf(admission);
    return reason === undefined ? [] : [waitingItemOf(admission, reason)];
  };
  return {
    queued: ready.filter((admission) => reasonOf(admission) === undefined).map(queuedItemOf),
    waiting: [
      ...verdicts.flatMap((verdict) =>
        Verdict.$is("Waiting")(verdict) ? [waitingItemOf(verdict.admission, verdict.reason)] : [],
      ),
      ...ready.flatMap(heldOf),
    ],
  };
};

export const makeDecisionQueue = Effect.gen(function* () {
  const queued = yield* Ref.make<ReadonlyMap<WorkItemKey, number | null>>(new Map());
  const wake = yield* Queue.sliding<void>(1);
  const add = (items: ReadonlyArray<WorkItemKey>, changedAtMillis: number | null) =>
    Ref.update(
      queued,
      (current) =>
        new Map([
          ...current,
          ...items.map((item) => [item, earliestOf([current.get(item), changedAtMillis])] as const),
        ]),
    ).pipe(Effect.andThen(Queue.offer(wake, undefined)), Effect.asVoid);
  return {
    enqueue: (items: ReadonlyArray<WorkItemKey>) => add(items, null),
    enqueueChange: (item: WorkItemKey) =>
      Effect.flatMap(Clock.currentTimeMillis, (atMillis) => add([item], atMillis)),
    take: Ref.getAndSet(queued, new Map<WorkItemKey, number | null>()),
    awaitQueued: Queue.take(wake),
  };
});

type DecisionQueue = Effect.Success<typeof makeDecisionQueue>;

interface Decided {
  readonly verdicts: ReadonlyMap<WorkItemKey, ReadonlyArray<Verdict>>;
  readonly storedFingerprints: ReadonlyMap<WorkItemKey, string>;
  readonly subscriptionsFingerprint: string;
}

interface PendingWork {
  readonly storedByItem: ReadonlyMap<WorkItemKey, ReadonlyArray<TriggerAdmission>>;
  readonly subscriptions: ReadonlyArray<TriggerSubscription>;
  readonly enabled: ReadonlySet<WorkflowId>;
  readonly subscriptionsFingerprint: string;
}

export const make = <E>(options: {
  readonly sources: ReadonlyArray<TriggerSource>;
  readonly conditionEntries: ReadonlySet<WorkflowCatalogKey>;
  readonly conditionState: ConditionState;
  readonly decisions: DecisionQueue;
  readonly decided: Effect.Effect<void>;
  readonly admitted: PubSub.PubSub<TriggerAdmission>;
  readonly publishedSubscriptions: Effect.Effect<ReadonlyArray<TriggerSubscription>, E>;
}) =>
  Effect.gen(function* () {
    const { conditionState, decisions } = options;
    const workflows = yield* Workflows;
    const coordination = yield* Coordination;
    const store = yield* TriggerObservationStore;
    const writes = yield* CoordinationWrites;
    const context = {
      conditionEntries: options.conditionEntries,
      filterNames: new Map(
        options.sources.flatMap(({ filters = [] }) => filters).map(({ key, name }) => [key, name]),
      ),
    } satisfies DecisionContext;
    const decided = yield* Ref.make<Decided>({
      verdicts: new Map(),
      storedFingerprints: new Map(),
      subscriptionsFingerprint: "",
    });
    const rejections = yield* Ref.make<ReadonlyMap<string, string>>(new Map());
    const timers = yield* FiberMap.make<WorkItemKey>();
    const deciding = Semaphore.makeUnsafe(1);

    const readPending = Effect.fn("TriggerObservation.readPending")(function* () {
      const [stored, listed, subscriptions] = yield* Effect.all(
        [store.admissions, workflows.list, options.publishedSubscriptions],
        { concurrency: 1 },
      );
      const enabled = new Set(listed.workflows.filter(({ enabled }) => enabled).map(({ id }) => id));
      return {
        storedByItem: Map.groupBy(stored, ({ event }) => keyOf(event.key)),
        subscriptions,
        enabled,
        subscriptionsFingerprint: `${[...enabled].join(",")}:${fingerprintOf(subscriptions)}`,
      } satisfies PendingWork;
    });

    const decideAfter = (item: WorkItemKey, delay: Duration.Input) =>
      FiberMap.run(timers, item, Effect.sleep(delay).pipe(Effect.andThen(decisions.enqueue([item])))).pipe(
        Effect.asVoid,
      );

    const withdraw = (admissions: ReadonlyArray<TriggerAdmission>) =>
      Effect.forEach(admissions, (admission) => store.complete(admission, "withdrawn"), {
        concurrency: 1,
        discard: true,
      });

    const wakeFollowUp = Effect.fn("TriggerObservation.wakeFollowUp")(function* (
      ref: WorkItemRef,
      facts: ItemFacts,
    ) {
      const decision = decideItem(facts, context);
      if (!decision.followUp.handBack) return { facts, decision };
      yield* withdraw(decision.followUp.superseded);
      const next = {
        ...facts,
        stored: facts.stored.filter((row) => !decision.followUp.superseded.includes(row)),
        view: yield* coordination.handBack(ref, { by: defaultClaimant }),
      };
      return { facts: next, decision: decideItem(next, context) };
    });

    const forgetItem = (item: WorkItemKey) =>
      Ref.update(decided, (current) => ({
        ...current,
        verdicts: without(current.verdicts, item),
        storedFingerprints: without(current.storedFingerprints, item),
      }));

    const decide = Effect.fn("TriggerObservation.decide")(function* (
      item: WorkItemKey,
      changedAtMillis: number | null,
      current: PendingWork,
    ) {
      yield* Effect.annotateCurrentSpan({ item });
      const stored = current.storedByItem.get(item) ?? [];
      const conditions = yield* conditionState.heldOf(item);
      const ref = [...stored.map(({ event }) => event.key), ...conditions.map(({ key }) => key)].at(0);
      if (ref === undefined) return yield* forgetItem(item);
      const view = yield* coordination.read(ref);
      const nowMillis = yield* Clock.currentTimeMillis;
      const { facts, decision } = yield* wakeFollowUp(ref, {
        stored,
        conditions,
        subscriptions: current.subscriptions,
        enabled: current.enabled,
        view,
        readAtMillis: nowMillis,
      });
      yield* withdraw(decision.withdrawn);
      yield* conditionState.settle(decision.conditions);
      const remaining = facts.stored.filter((row) => !decision.withdrawn.includes(row));
      const previous = yield* Ref.getAndUpdate(decided, (state) => ({
        ...state,
        verdicts:
          decision.verdicts.length === 0
            ? without(state.verdicts, item)
            : new Map(state.verdicts).set(item, decision.verdicts),
        storedFingerprints:
          remaining.length === 0
            ? without(state.storedFingerprints, item)
            : new Map(state.storedFingerprints).set(item, rowsFingerprint(remaining)),
      }));
      yield* Effect.annotateCurrentSpan({ verdicts: decision.verdicts.map(({ _tag }) => _tag).join(",") });
      const becameReady = hasReady(decision.verdicts) && !hasReady(previous.verdicts.get(item) ?? []);
      if (becameReady && changedAtMillis !== null) {
        yield* Metric.update(changeToReadyDuration, Duration.millis(nowMillis - changedAtMillis));
      }
      const retryAtMillis = retryAtOf(decision.verdicts);
      if (retryAtMillis !== null) yield* decideAfter(item, Duration.millis(retryAtMillis - nowMillis));
    });

    const decideLater = (items: ReadonlyArray<WorkItemKey>, cause: Cause.Cause<unknown>) =>
      Effect.logWarning("Trigger observation did not decide a Work item; it decides it again later", {
        cause,
      }).pipe(
        Effect.andThen(() =>
          Effect.forEach(items, (item) => decideAfter(item, providerPollInterval), {
            concurrency: 1,
            discard: true,
          }),
        ),
      );

    const decideLaterOnFailure =
      (items: ReadonlyArray<WorkItemKey>) =>
      <A, E2, R>(effect: Effect.Effect<A, E2, R>) =>
        effect.pipe(
          Effect.catchCause((cause) =>
            Cause.hasInterruptsOnly(cause) ? Effect.interrupt : decideLater(items, cause),
          ),
        );

    const decideEntry = (
      [item, changedAtMillis]: readonly [WorkItemKey, number | null],
      current: PendingWork,
    ) =>
      decide(item, changedAtMillis, current).pipe(
        decideLaterOnFailure([item]),
        Effect.annotateLogs({ item }),
      );

    const decideBatch = (batch: ReadonlyMap<WorkItemKey, number | null>, decided: Effect.Effect<void>) =>
      readPending().pipe(
        Effect.flatMap((current) =>
          Effect.forEach(batch, (entry) => decideEntry(entry, current), { concurrency: 1, discard: true }),
        ),
        decideLaterOnFailure([...batch.keys()]),
        Effect.andThen(decided),
      );

    const decideQueued = (decided: Effect.Effect<void>): Effect.Effect<void> =>
      decisions.take.pipe(
        Effect.flatMap((batch) =>
          batch.size === 0
            ? Effect.void
            : Effect.andThen(decideBatch(batch, decided), () => decideQueued(decided)),
        ),
      );

    const resync = Effect.fn("TriggerObservation.resync")(function* () {
      const current = yield* readPending();
      const { verdicts, storedFingerprints, subscriptionsFingerprint } = yield* Ref.get(decided);
      if (subscriptionsFingerprint !== current.subscriptionsFingerprint) {
        yield* Ref.update(decided, (state) => ({
          ...state,
          subscriptionsFingerprint: current.subscriptionsFingerprint,
        }));
        yield* conditionState.clearSettled;
        const held = yield* conditionState.items;
        return yield* decisions.enqueue([...verdicts.keys(), ...current.storedByItem.keys(), ...held]);
      }
      const items = new Set([...current.storedByItem.keys(), ...storedFingerprints.keys()]);
      const isMoved = (item: WorkItemKey) =>
        rowsFingerprint(current.storedByItem.get(item) ?? []) !== (storedFingerprints.get(item) ?? noRows);
      yield* decisions.enqueue([...items].filter(isMoved));
    });

    const admitted = yield* PubSub.subscribe(options.admitted);
    yield* PubSub.take(admitted).pipe(
      Effect.flatMap(({ event }) => decisions.enqueueChange(keyOf(event.key))),
      Effect.forever,
      Effect.forkScoped,
    );
    const written = yield* writes.subscribe;
    yield* PubSub.take(written).pipe(
      Effect.flatMap((item) => decisions.enqueue([item])),
      Effect.forever,
      Effect.forkScoped,
    );
    yield* decisions.awaitQueued.pipe(
      Effect.andThen(deciding.withPermit(decideQueued(options.decided))),
      Effect.forever,
      Effect.forkScoped,
    );

    const verdictsNow = Effect.fn("TriggerObservation.verdicts")(function* () {
      yield* resync();
      yield* deciding.withPermit(decideQueued(Effect.void));
      return [...(yield* Ref.get(decided)).verdicts.values()].flat();
    });

    const keepLiveRejections = (ready: ReadonlyArray<TriggerAdmission>) =>
      Ref.update(rejections, (current) => liveRejectionsOf(current, new Set(ready.map(admissionKey))));

    return {
      eligible: verdictsNow().pipe(
        Effect.map(readyOf),
        Effect.tap(keepLiveRejections),
        Effect.catchCause(() => Effect.succeed([])),
      ),
      queue: verdictsNow().pipe(Effect.zipWith(Ref.get(rejections), queueOf)),
      recordRejection: (admission: TriggerAdmission, reason: string) =>
        Ref.update(rejections, (current) => new Map(current).set(admissionKey(admission), reason)),
      clearRejection: (admission: TriggerAdmission) =>
        Ref.update(rejections, (current) => without(current, admissionKey(admission))),
    };
  });
