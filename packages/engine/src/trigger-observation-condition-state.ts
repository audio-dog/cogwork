import { keyOf, type WorkflowCatalogKey, type WorkItemKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { Coordination, type CoordinationView } from "./coordination";
import { lineageActed, type TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { addressedSubscriptions } from "./trigger-observation-subscriptions";
import {
  type ConditionState as ReportedConditionState,
  filterResultsOf,
  type TriggerEvent,
  type TriggerSubscription,
} from "./trigger-source";
import { operationKeyOf } from "./workflow-run-admission";

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

const conditionIdentity = (event: TriggerEvent) =>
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
  readonly settled: ReadonlyMap<string, string>;
}

interface ConditionDecision {
  readonly event: TriggerEvent;
  readonly addressed: ReadonlyArray<TriggerSubscription>;
  readonly unprocessed: ReadonlyArray<TriggerSubscription>;
}

export const without = <K, A>(entries: ReadonlyMap<K, A>, key: K) =>
  new Map([...entries].filter(([candidate]) => candidate !== key));

const heldEvent = (current: HeldConditions, event: TriggerEvent) =>
  current.items.get(keyOf(event.key))?.get(conditionIdentity(event));

const withEvent = (items: HeldConditions["items"], event: TriggerEvent) => {
  const item = keyOf(event.key);
  return new Map(items).set(item, new Map(items.get(item)).set(conditionIdentity(event), event));
};

const withoutEvent = (items: HeldConditions["items"], event: TriggerEvent) => {
  const item = keyOf(event.key);
  const remaining = without(items.get(item) ?? new Map<string, TriggerEvent>(), conditionIdentity(event));
  return remaining.size === 0 ? without(items, item) : new Map(items).set(item, remaining);
};

export const conditionEventsOf = ({
  _tag,
  conditions,
  filters,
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
  return { items, settled: new Map(current.settled).set(conditionIdentity(event), event.revision) };
};

const replacedConditions = (current: HeldConditions, event: TriggerEvent) => {
  const identity = conditionIdentity(event);
  const isUnchanged =
    current.settled.get(identity) === event.revision || Equal.equals(heldEvent(current, event), event);
  if (isUnchanged) return [false, current] as const;
  return [
    true,
    { items: withEvent(current.items, event), settled: without(current.settled, identity) },
  ] as const;
};

const reportedConditions = (
  current: HeldConditions,
  item: WorkItemKey,
  events: ReadonlyArray<TriggerEvent>,
) => {
  const next = new Map(events.map((event) => [conditionIdentity(event), event]));
  const isChanged = !Equal.equals(current.items.get(item) ?? new Map<string, TriggerEvent>(), next);
  const items = next.size === 0 ? without(current.items, item) : new Map(current.items).set(item, next);
  const settled = new Map([...current.settled].filter(([identity]) => !next.has(identity)));
  return [isChanged, { items, settled }] as const;
};

export const isConditionMatchRow =
  (conditionEntries: ReadonlySet<WorkflowCatalogKey>) => (admission: TriggerAdmission) =>
    conditionEntries.has(admission.event.entry) && !lineageActed(admission);

export const make = (changed: (item: WorkItemKey) => Effect.Effect<void>) =>
  Effect.gen(function* () {
    const held = yield* Ref.make<HeldConditions>({ items: new Map(), settled: new Map() });

    const signalWhen = (event: TriggerEvent) => (isChanged: boolean) =>
      isChanged ? changed(keyOf(event.key)) : Effect.void;

    const holdsRevision = (event: TriggerEvent) =>
      Effect.map(
        Ref.get(held),
        (current) =>
          heldEvent(current, event)?.revision === event.revision ||
          current.settled.get(conditionIdentity(event)) === event.revision,
      );

    const replace = (event: TriggerEvent) =>
      Ref.modify(held, (current) => replacedConditions(current, event)).pipe(
        Effect.flatMap(signalWhen(event)),
      );

    const forget = (event: TriggerEvent) =>
      Ref.modify(held, (current) => [
        heldEvent(current, event) !== undefined,
        {
          items: withoutEvent(current.items, event),
          settled: without(current.settled, conditionIdentity(event)),
        },
      ]).pipe(Effect.flatMap(signalWhen(event)));

    const report = (item: WorkItemKey, events: ReadonlyArray<TriggerEvent>) =>
      Ref.modify(held, (current) => reportedConditions(current, item, events)).pipe(
        Effect.flatMap((isChanged) => (isChanged ? changed(item) : Effect.void)),
      );

    return {
      holdsRevision,
      replace,
      forget,
      report,
      heldOf: (item: WorkItemKey) =>
        Effect.map(Ref.get(held), ({ items }) => [...(items.get(item)?.values() ?? [])]),
      items: Effect.map(Ref.get(held), ({ items }) => [...items.keys()]),
      clearSettled: Ref.update(held, (current) => ({ ...current, settled: new Map() })),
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
