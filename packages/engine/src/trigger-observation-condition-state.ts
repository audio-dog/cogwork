import { keyOf, type WorkflowCatalogKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { Coordination } from "./coordination";
import { admittedLineage, lineageActed, type TriggerAdmission } from "./trigger-observation-admission";
import { TriggerObservationStore } from "./trigger-observation-store";
import { addressedSubscriptions } from "./trigger-observation-subscriptions";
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

export const isConditionMatchRow =
  (conditionEntries: ReadonlySet<WorkflowCatalogKey>) => (admission: TriggerAdmission) =>
    conditionEntries.has(admission.event.entry) && !lineageActed(admission);

export const make = Effect.gen(function* () {
  const states = yield* Ref.make<ReadonlyMap<string, TriggerEvent>>(new Map());

  const holdsRevision = (event: TriggerEvent) =>
    Effect.map(
      Ref.get(states),
      (current) => current.get(conditionIdentity(event))?.revision === event.revision,
    );

  const replace = (event: TriggerEvent) =>
    Ref.update(states, (current) => new Map(current).set(conditionIdentity(event), event));

  const forget = (event: TriggerEvent) =>
    Ref.update(states, (current) => {
      const next = new Map(current);
      next.delete(conditionIdentity(event));
      return next;
    });

  const matches = (subscriptions: ReadonlyArray<TriggerSubscription>) =>
    Effect.map(Ref.get(states), (current) =>
      [...current.values()].flatMap((event) =>
        addressedSubscriptions(subscriptions, event).map(
          (subscription) =>
            ({ event, subscription, lineage: admittedLineage(event) }) satisfies TriggerAdmission,
        ),
      ),
    );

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
