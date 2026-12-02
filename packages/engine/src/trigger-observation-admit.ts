import { ParkReason, type WorkflowCatalogKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as PubSub from "effect/PubSub";

import { Coordination } from "./coordination";
import { sourceFailure } from "./provider-trigger-source";
import { WorkspaceRegistry } from "./registry-service";
import { admittedLineage, type TriggerAdmission } from "./trigger-observation-admission";
import { AssigneeGate } from "./trigger-observation-assignees";
import type { ConditionState } from "./trigger-observation-condition-state";
import { TriggerObservationStore } from "./trigger-observation-store";
import {
  addressedSubscriptions,
  matchTriggerEvent,
  sourceSubscriptions,
  startsSamePublishedTrigger,
  subscriptionIdentity,
  subscriptionsOf,
} from "./trigger-observation-subscriptions";
import {
  ownsEntry,
  Recheck,
  type TriggerEvent,
  type TriggerSource,
  type TriggerSubscription,
} from "./trigger-source";
import { Workflows } from "./workflow";

const admissionsOf = (subscriptions: ReadonlyArray<TriggerSubscription>, event: TriggerEvent) =>
  subscriptions.map(
    (subscription) => ({ event, subscription, lineage: admittedLineage(event) }) satisfies TriggerAdmission,
  );

const planRejectionOf = (event: TriggerEvent) =>
  Predicate.isTagged(event.payload, "GranolaNoteRejected")
    ? ParkReason.cases.PlanRejected.make(
        { reason: event.payload.reason, entry: event.entry },
        { disableChecks: true },
      )
    : null;

const samePlanRejection = (left: ParkReason | undefined, right: ParkReason | null) =>
  Predicate.isTagged(left, "PlanRejected") &&
  Predicate.isTagged(right, "PlanRejected") &&
  left.reason === right.reason &&
  left.entry === right.entry;

export const make = (
  sources: ReadonlyArray<TriggerSource>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
  changes: PubSub.PubSub<TriggerAdmission>,
  conditionState: ConditionState,
) =>
  Effect.gen(function* () {
    const workflows = yield* Workflows;
    const coordination = yield* Coordination;
    const store = yield* TriggerObservationStore;
    const registry = yield* WorkspaceRegistry;
    const passesAssigneeGate = yield* AssigneeGate;

    const publishedSubscriptions = Effect.fn("TriggerObservation.publishedSubscriptions")(function* () {
      const [listed, registryState] = yield* Effect.all([workflows.list, registry.state], { concurrency: 1 });
      return subscriptionsOf(
        listed.workflows,
        registryState.workspaces.map(({ config }) => config.id),
        conditionEntries,
      );
    });

    const publish = (admissions: ReadonlyArray<TriggerAdmission>) =>
      Effect.forEach(admissions, (admission) => PubSub.publish(changes, admission), {
        concurrency: 1,
        discard: true,
      });

    const observeCondition = Effect.fn("TriggerObservation.observeCondition")(function* (
      addressed: ReadonlyArray<TriggerSubscription>,
      event: TriggerEvent,
    ) {
      if (addressed.length === 0) return;
      if (yield* conditionState.holdsRevision(event)) return yield* conditionState.replace(event);
      const outcome = yield* coordination.observe(event.key, event.revision, event.cause);
      yield* conditionState.replace(event);
      if (outcome === "redelivered") return;
      yield* publish(admissionsOf(matchTriggerEvent(addressed, event), event));
    });

    const admitOccurrence = Effect.fn("TriggerObservation.admitOccurrence")(function* (
      source: TriggerSource,
      active: ReadonlyArray<TriggerSubscription>,
      event: TriggerEvent,
    ) {
      const outcome = yield* coordination.observe(event.key, event.revision, event.cause);
      const redelivered = outcome === "redelivered";
      const matching = matchTriggerEvent(active, event);
      if (matching.length === 0) return;
      const redeliveryView = redelivered ? yield* coordination.read(event.key) : null;
      const isStaleRedelivery =
        redeliveryView !== null && redeliveryView.revision?.observed !== event.revision;
      if (isStaleRedelivery) return;
      const processed = redeliveryView?.revision?.processed ?? {};
      const matched = matching.filter(({ workflow }) => processed[workflow] !== event.revision);
      if (matched.length === 0) return;
      const admissions = admissionsOf(matched, event);
      const rejection = planRejectionOf(event);
      const isAlreadyParked = samePlanRejection(redeliveryView?.park?.reason, rejection);
      if (rejection !== null && !isAlreadyParked) yield* coordination.park(event.key, rejection);
      yield* store.putAll(admissions);
      yield* source.acknowledge?.(event, matched) ?? Effect.void;
      if (redelivered) return;
      yield* publish(admissions);
    });

    const admit = Effect.fn("TriggerObservation.admit")(function* (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      event: TriggerEvent,
    ) {
      const isCondition = conditionEntries.has(event.entry);
      const passesGate = yield* passesAssigneeGate(event).pipe(
        Effect.mapError((error) => sourceFailure(source.id, error)),
      );
      if (!passesGate) return yield* isCondition ? conditionState.forget(event) : Effect.void;
      const current = new Set(
        sourceSubscriptions(source, yield* publishedSubscriptions()).map(subscriptionIdentity),
      );
      const active = subscriptions.filter((subscription) => current.has(subscriptionIdentity(subscription)));
      if (active.length === 0) return;
      if (isCondition) return yield* observeCondition(addressedSubscriptions(active, event), event);
      yield* admitOccurrence(source, active, event);
    });

    const recheck = Effect.fn("TriggerObservation.recheck")(function* (admission: TriggerAdmission) {
      const source = sources.find((candidate) => ownsEntry(candidate, admission.event.entry));
      if (!source?.recheck) return Recheck.Matches();
      const published = (yield* publishedSubscriptions()).find((candidate) =>
        startsSamePublishedTrigger(candidate, admission),
      );
      if (published === undefined) return Recheck.Matches();
      return yield* source
        .recheck(admission.event, published)
        .pipe(
          Effect.catchTag("SourceFailure", (error) =>
            Effect.logWarning("Trigger recheck failed; the item counts as matching", { error }).pipe(
              Effect.map(() => Recheck.Matches()),
            ),
          ),
        );
    });

    return { admit, recheck, publishedSubscriptions };
  });

export type Admit = Effect.Success<ReturnType<typeof make>>["admit"];
