import { keyOf, type WorkflowCatalogKey, type WorkItemKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";

import { Coordination, type CoordinationView } from "../coordination";
import type { StackSelection } from "../stack-selection";
import { operationKeyOf } from "../workflow-run-admission";
import { lineageActed, type TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { addressedSubscriptions } from "./trigger-observation-subscriptions";
import {
  type ConditionState as ReportedConditionState,
  filterResultsOf,
  type TriggerEvent,
  type TriggerEventWithoutProse,
  type TriggerSubscription,
} from "./trigger-source";

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

const conditionIdentity = (event: TriggerEventWithoutProse) =>
  Option.getOrThrow(
    encodeJson([
      keyOf(event.key),
      event.entry,
      event.workspace,
      event.target ?? null,
      event.parameters ?? [],
    ]),
  );

interface HeldConditions {
  readonly items: ReadonlyMap<WorkItemKey, ReadonlyMap<string, TriggerEvent>>;
  readonly settled: ReadonlyMap<WorkItemKey, ReadonlyMap<string, string>>;
}

interface LastRead {
  readonly held: ReadonlySet<string>;
  readonly subscriptions: ReadonlyArray<TriggerSubscription>;
}

const endedIn = (read: LastRead | undefined, event: TriggerEventWithoutProse) =>
  read !== undefined &&
  !read.held.has(conditionIdentity(event)) &&
  addressedSubscriptions(read.subscriptions, event).length > 0;

interface ConditionDecision {
  readonly event: TriggerEvent;
  readonly addressed: ReadonlyArray<TriggerSubscription>;
  readonly unprocessed: ReadonlyArray<TriggerSubscription>;
}

export const without = <K, A>(entries: ReadonlyMap<K, A>, key: K) =>
  new Map([...entries].filter(([candidate]) => candidate !== key));

const setOrDropEmpty = <K, A extends ReadonlyMap<string, unknown>>(
  entries: ReadonlyMap<K, A>,
  key: K,
  held: A,
) => (held.size === 0 ? without(entries, key) : new Map(entries).set(key, held));

const heldEvent = (current: HeldConditions, event: TriggerEvent) =>
  current.items.get(keyOf(event.key))?.get(conditionIdentity(event));

const withoutEvent = (items: HeldConditions["items"], event: TriggerEvent) => {
  const item = keyOf(event.key);
  const remaining = without(items.get(item) ?? new Map<string, TriggerEvent>(), conditionIdentity(event));
  return setOrDropEmpty(items, item, remaining);
};

export const conditionEventsOf = ({
  _tag,
  conditions,
  filters,
  stackSelection: _stackSelection,
  ...described
}: ReportedConditionState): ReadonlyArray<TriggerEvent> => {
  const filterResults = filterResultsOf(filters);
  return conditions.map((condition) => ({ ...described, ...condition, ...filterResults }));
};

export const decisionOf = (
  subscriptions: ReadonlyArray<TriggerSubscription>,
  event: TriggerEvent,
  view: CoordinationView,
): ConditionDecision => {
  const addressed = addressedSubscriptions(subscriptions, event);
  const processed = view.revision?.processed ?? {};
  return {
    event,
    addressed,
    unprocessed: addressed.filter(({ workflow }) => processed[workflow] !== event.revision),
  };
};

const settleDecision = (current: HeldConditions, { event, addressed, unprocessed }: ConditionDecision) => {
  const isStillHeld = heldEvent(current, event)?.revision === event.revision;
  if (!isStillHeld || unprocessed.length > 0) return current;
  const items = withoutEvent(current.items, event);
  if (addressed.length === 0) return { ...current, items };
  const item = keyOf(event.key);
  const settledOfItem = new Map(current.settled.get(item)).set(conditionIdentity(event), event.revision);
  return { items, settled: new Map(current.settled).set(item, settledOfItem) };
};

const reportedConditions = (
  current: HeldConditions,
  item: WorkItemKey,
  events: ReadonlyArray<TriggerEvent>,
) => {
  const next = new Map(events.map((event) => [conditionIdentity(event), event]));
  const isChanged = !Equal.equals(current.items.get(item) ?? new Map<string, TriggerEvent>(), next);
  const items = setOrDropEmpty(current.items, item, next);
  const stillSettled = new Map(
    [...(current.settled.get(item) ?? [])].filter(([identity]) => !next.has(identity)),
  );
  const settled = setOrDropEmpty(current.settled, item, stillSettled);
  return [isChanged, { items, settled }] as const;
};

export const isConditionMatchRow =
  (conditionEntries: ReadonlySet<WorkflowCatalogKey>) => (admission: TriggerAdmission) =>
    conditionEntries.has(admission.event.entry) && !lineageActed(admission);

export const make = (changed: (item: WorkItemKey) => Effect.Effect<void>) =>
  Effect.gen(function* () {
    const held = yield* Ref.make<HeldConditions>({ items: new Map(), settled: new Map() });
    const stacks = yield* Ref.make<ReadonlyMap<WorkItemKey, StackSelection>>(new Map());
    const reads = yield* Ref.make<ReadonlyMap<WorkItemKey, LastRead>>(new Map());
    const itemGate = Semaphore.makeUnsafe(1);

    const holdsRevision = (event: TriggerEvent) =>
      Effect.map(
        Ref.get(held),
        (current) =>
          heldEvent(current, event)?.revision === event.revision ||
          current.settled.get(keyOf(event.key))?.get(conditionIdentity(event)) === event.revision,
      );

    const holdStack = (item: WorkItemKey, stackSelection: StackSelection | undefined) =>
      stackSelection === undefined
        ? Effect.succeed(false)
        : Ref.modify(stacks, (current) => [
            !Equal.equals(current.get(item), stackSelection),
            new Map(current).set(item, stackSelection),
          ]);

    const changedIfEither = (item: WorkItemKey) => (changes: ReadonlyArray<boolean>) =>
      changes.some(Boolean) ? changed(item) : Effect.void;

    const report = (
      item: WorkItemKey,
      events: ReadonlyArray<TriggerEvent>,
      stackSelection?: StackSelection,
    ) =>
      Effect.all(
        [
          Ref.modify(held, (current) => reportedConditions(current, item, events)),
          holdStack(item, stackSelection),
        ],
        { concurrency: 1 },
      ).pipe(Effect.flatMap(changedIfEither(item)));

    const refreshRead = (
      item: WorkItemKey,
      { filters, stackSelection }: Pick<ReportedConditionState, "filters" | "stackSelection">,
    ) => {
      const read = new Set(filters.map(({ filter }) => filter));
      const results = filterResultsOf(filters);
      const refreshedEvent = (event: TriggerEvent) => ({
        ...event,
        passes: [...(event.passes ?? []).filter((filter) => !read.has(filter)), ...results.passes],
        failureReasons: [
          ...(event.failureReasons ?? []).filter(({ filter }) => !read.has(filter)),
          ...results.failureReasons,
        ],
      });
      const refreshed = (current: HeldConditions) =>
        [...(current.items.get(item)?.values() ?? [])].map(refreshedEvent);
      return Effect.all(
        [
          Ref.modify(held, (current) => reportedConditions(current, item, refreshed(current))),
          holdStack(item, stackSelection),
        ],
        { concurrency: 1 },
      ).pipe(Effect.flatMap(changedIfEither(item)));
    };

    return {
      holdsRevision,
      report,
      refreshRead,
      stackOf: (item: WorkItemKey) => Effect.map(Ref.get(stacks), (current) => current.get(item)),
      heldOf: (item: WorkItemKey) =>
        Effect.map(Ref.get(held), ({ items }) => [...(items.get(item)?.values() ?? [])]),
      items: Effect.map(Ref.get(held), ({ items }) => [...items.keys()]),
      recordRead: (
        item: WorkItemKey,
        events: ReadonlyArray<TriggerEvent>,
        subscriptions: ReadonlyArray<TriggerSubscription>,
      ) =>
        Ref.update(reads, (current) =>
          new Map(current).set(item, { held: new Set(events.map(conditionIdentity)), subscriptions }),
        ),
      ended: (event: TriggerEventWithoutProse) =>
        Effect.map(Ref.get(reads), (current) => endedIn(current.get(keyOf(event.key)), event)),
      clearSettled: Ref.update(held, (current) => ({ ...current, settled: new Map() })),
      // An admission observes a revision and holds or stores it under this gate, and Start over
      // deletes the records and drops the state under it. Without the gate, an admission in flight
      // keeps a revision whose record Start over deleted.
      exclusive: <A, E, R>(effect: Effect.Effect<A, E, R>) => itemGate.withPermit(effect),
      startOver: (item: WorkItemKey) =>
        Ref.update(held, ({ items, settled }) => ({
          items: without(items, item),
          settled: without(settled, item),
        })).pipe(Effect.andThen(Ref.update(stacks, (current) => without(current, item)))),
      settle: (decisions: ReadonlyArray<ConditionDecision>) =>
        Ref.update(held, (current) => decisions.reduce(settleDecision, current)),
    };
  });

export type ConditionState = Effect.Success<ReturnType<typeof make>>;

export const withdrawUnclaimedRows = Effect.fn("TriggerObservation.withdrawUnclaimedRows")(function* (
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
) {
  const store = yield* TriggerObservationStore;
  const coordination = yield* Coordination;
  const rows = (yield* store.admissions).filter(isConditionMatchRow(conditionEntries));
  yield* Effect.forEach(
    rows,
    (admission) =>
      coordination.read(admission.event.key).pipe(
        Effect.map((view) =>
          view.gate(operationKeyOf(admission, admission.subscription.operation), admission.event.revision),
        ),
        Effect.flatMap((gate) =>
          Predicate.isTagged(gate, "Open") ? store.complete(admission, "withdrawn") : Effect.void,
        ),
      ),
    { concurrency: 1, discard: true },
  );
});
