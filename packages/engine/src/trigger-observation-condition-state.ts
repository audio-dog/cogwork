import { keyOf, type WorkflowCatalogKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { Coordination, type CoordinationView } from "./coordination";
import { admittedLineage, lineageActed, type TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { addressedSubscriptions, fingerprintOf } from "./trigger-observation-subscriptions";
import type { TriggerEvent, TriggerSubscription } from "./trigger-source";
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
  readonly events: ReadonlyMap<string, TriggerEvent>;
  readonly settled: ReadonlyMap<string, string>;
  readonly fingerprint: string;
}

interface ConditionDecision {
  readonly event: TriggerEvent;
  readonly addressed: ReadonlyArray<TriggerSubscription>;
  readonly unprocessed: ReadonlyArray<TriggerSubscription>;
}

const without = <A>(entries: ReadonlyMap<string, A>, identity: string) =>
  new Map([...entries].filter(([key]) => key !== identity));

const decisionOf = (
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
  const identity = conditionIdentity(event);
  const isStillHeld = current.events.get(identity)?.revision === event.revision;
  if (!isStillHeld || unprocessed.length > 0) return current;
  const events = without(current.events, identity);
  if (addressed.length === 0) return { ...current, events };
  return { ...current, events, settled: new Map(current.settled).set(identity, event.revision) };
};

export const isConditionMatchRow =
  (conditionEntries: ReadonlySet<WorkflowCatalogKey>) => (admission: TriggerAdmission) =>
    conditionEntries.has(admission.event.entry) && !lineageActed(admission);

export const make = Effect.gen(function* () {
  const coordination = yield* Coordination;
  const held = yield* Ref.make<HeldConditions>({ events: new Map(), settled: new Map(), fingerprint: "" });

  const holdsRevision = (event: TriggerEvent) =>
    Effect.map(Ref.get(held), ({ events, settled }) => {
      const identity = conditionIdentity(event);
      return events.get(identity)?.revision === event.revision || settled.get(identity) === event.revision;
    });

  const replace = (event: TriggerEvent) =>
    Ref.update(held, (current) => {
      const identity = conditionIdentity(event);
      if (current.settled.get(identity) === event.revision) return current;
      return {
        ...current,
        events: new Map(current.events).set(identity, event),
        settled: without(current.settled, identity),
      };
    });

  const forget = (event: TriggerEvent) =>
    Ref.update(held, (current) => {
      const identity = conditionIdentity(event);
      return {
        ...current,
        events: without(current.events, identity),
        settled: without(current.settled, identity),
      };
    });

  const matches = Effect.fn("TriggerObservation.conditionMatches")(function* (
    subscriptions: ReadonlyArray<TriggerSubscription>,
  ) {
    const fingerprint = fingerprintOf(subscriptions);
    const { events } = yield* Ref.updateAndGet(held, (current) =>
      current.fingerprint === fingerprint ? current : { ...current, settled: new Map(), fingerprint },
    );
    const decisions = yield* Effect.forEach(
      events.values(),
      (event) => Effect.map(coordination.read(event.key), (view) => decisionOf(subscriptions, event, view)),
      { concurrency: 1 },
    );
    yield* Ref.update(held, (current) => decisions.reduce(settleDecision, current));
    return decisions.flatMap(({ event, unprocessed }) =>
      unprocessed.map(
        (subscription) =>
          ({ event, subscription, lineage: admittedLineage(event) }) satisfies TriggerAdmission,
      ),
    );
  });

  return { holdsRevision, replace, forget, matches };
});

export type ConditionState = Effect.Success<typeof make>;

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
