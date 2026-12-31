import { keyOf, ParkReason, type WorkflowCatalogKey, type WorkItemKey } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as PubSub from "effect/PubSub";

import { Coordination } from "../coordination";
import { WorkspaceRegistry } from "../registry-service";
import { RequestCaller } from "../request-budget";
import type { StackSelection } from "../stack-selection";
import { Workflows } from "../workflow";
import { sourceFailure } from "./provider-trigger-source";
import { admittedLineage, type TriggerAdmission } from "./trigger-observation-admission";
import { AssigneeGate } from "./trigger-observation-assignees";
import {
  type ConditionState as HeldConditionState,
  conditionEventsOf,
} from "./trigger-observation-condition-state";
import { TriggerObservationStore } from "./trigger-observation-store";
import {
  addressedSubscriptions,
  failingFilterReasons,
  matchTriggerEvent,
  sourceSubscriptions,
  startsSamePublishedTrigger,
  subscriptionIdentity,
  subscriptionsOf,
} from "./trigger-observation-subscriptions";
import {
  type ConditionState,
  filterResultsOf,
  isConditionState,
  ItemRead,
  ownsEntry,
  Recheck,
  type SourceFailure,
  type TriggerEvent,
  type TriggerSource,
  type TriggerSubscription,
} from "./trigger-source";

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

const waitingAfterFailedRead = (error: SourceFailure) =>
  Effect.logWarning("Trigger source did not read the item; it waits", { error }).pipe(
    Effect.as(Recheck.Waiting({ reason: `its source cannot read it: ${error.message}` })),
  );

const notRead = Recheck.Matches({ workContext: undefined, stackSelection: undefined });

const samePlanRejection = (left: ParkReason | undefined, right: ParkReason | null) =>
  Predicate.isTagged(left, "PlanRejected") &&
  Predicate.isTagged(right, "PlanRejected") &&
  left.reason === right.reason &&
  left.entry === right.entry;

export const make = (
  sources: ReadonlyArray<TriggerSource>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
  admitted: PubSub.PubSub<TriggerAdmission>,
  conditionState: HeldConditionState,
) =>
  Effect.gen(function* () {
    const workflows = yield* Workflows;
    const coordination = yield* Coordination;
    const store = yield* TriggerObservationStore;
    const registry = yield* WorkspaceRegistry;
    const { passesAssigneeGate } = yield* AssigneeGate;
    const filterNames = new Map(
      sources.flatMap(({ filters = [] }) => filters).map(({ key, name }) => [key, name]),
    );

    const publishedSubscriptions = Effect.fn("TriggerObservation.publishedSubscriptions")(function* () {
      const [listed, registryState] = yield* Effect.all([workflows.list, registry.state], { concurrency: 1 });
      return subscriptionsOf(
        listed.workflows,
        registryState.workspaces.map(({ config }) => config.id),
        conditionEntries,
      );
    });

    const publish = (admissions: ReadonlyArray<TriggerAdmission>) =>
      Effect.forEach(admissions, (admission) => PubSub.publish(admitted, admission), {
        concurrency: 1,
        discard: true,
      });

    const firstObserved = Effect.fn("TriggerObservation.firstObserved")(function* (event: TriggerEvent) {
      if (yield* conditionState.holdsRevision(event)) return [];
      const outcome = yield* coordination.observe(event.key, event.revision, event.cause);
      return outcome === "redelivered" ? [] : [event];
    });

    const observeAndHold = Effect.fn("TriggerObservation.observeAndHold")(function* (
      item: WorkItemKey,
      addressed: ReadonlyArray<TriggerEvent>,
      stackSelection: StackSelection | undefined,
    ) {
      const observed = yield* Effect.forEach(addressed, firstObserved, { concurrency: 1 });
      yield* conditionState.report(item, addressed, stackSelection);
      return observed.flat();
    });

    const publishMatches = (
      active: ReadonlyArray<TriggerSubscription>,
      events: ReadonlyArray<TriggerEvent>,
    ) => publish(events.flatMap((event) => admissionsOf(matchTriggerEvent(active, event), event)));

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
      yield* publish(admissions);
    });

    const activeSubscriptions = Effect.fn("TriggerObservation.activeSubscriptions")(function* (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
    ) {
      const current = new Set(
        sourceSubscriptions(source, yield* publishedSubscriptions()).map(subscriptionIdentity),
      );
      return subscriptions.filter((subscription) => current.has(subscriptionIdentity(subscription)));
    });

    const admitEvent = Effect.fn("TriggerObservation.admitEvent")(function* (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      event: TriggerEvent,
    ) {
      const passesGate = yield* passesAssigneeGate(event).pipe(
        Effect.mapError((error) => sourceFailure(source.id, error)),
      );
      if (!passesGate) return;
      const active = yield* activeSubscriptions(source, subscriptions);
      if (active.length === 0) return;
      yield* conditionState.exclusive(admitOccurrence(source, active, event));
    });

    const admitConditionState = Effect.fn("TriggerObservation.admitConditionState")(function* (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      state: ConditionState,
    ) {
      const passesGate = yield* passesAssigneeGate(state).pipe(
        Effect.mapError((error) => sourceFailure(source.id, error)),
      );
      const active = passesGate ? yield* activeSubscriptions(source, subscriptions) : [];
      const item = keyOf(state.key);
      const events = conditionEventsOf(state);
      const addressed = events.filter((event) => addressedSubscriptions(active, event).length > 0);
      const observed = yield* conditionState.exclusive(
        conditionState
          .recordRead(item, events, subscriptions)
          .pipe(Effect.andThen(observeAndHold(item, addressed, state.stackSelection))),
      );
      yield* publishMatches(active, observed);
    });

    const admit = (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      report: ConditionState | TriggerEvent,
    ) =>
      (isConditionState(report)
        ? admitConditionState(source, subscriptions, report)
        : admitEvent(source, subscriptions, report)
      ).pipe(Effect.provideService(RequestCaller, "trigger-poll"));

    const recheckRead = Effect.fn("TriggerObservation.recheckRead")(function* (
      published: TriggerSubscription,
      admission: TriggerAdmission,
      read: ItemRead,
    ) {
      if (ItemRead.$is("Ended")(read)) return Recheck.Ended({ reason: read.reason });
      yield* conditionState.refreshRead(keyOf(admission.event.key), read);
      const { passes, failureReasons } = filterResultsOf(read.filters);
      const fresh = { ...admission.event, passes, failureReasons };
      const reasons = failingFilterReasons(published, fresh, filterNames);
      if (reasons.length > 0) return Recheck.Waiting({ reason: reasons.join(", ") });
      return Recheck.Matches({ workContext: read.workContext, stackSelection: read.stackSelection });
    });

    const ownershipLapse = (admission: TriggerAdmission) =>
      passesAssigneeGate(admission.event).pipe(
        Effect.map((owned) => (owned ? null : "no allowlisted assignee owns it now")),
        Effect.catch((error) => Effect.succeed(`its assignees cannot be read: ${error.message}`)),
      );

    const recheck = Effect.fn("TriggerObservation.recheck")(
      function* (admission: TriggerAdmission) {
        const source = sources.find((candidate) => ownsEntry(candidate, admission.event.entry));
        const published = (yield* publishedSubscriptions()).find((candidate) =>
          startsSamePublishedTrigger(candidate, admission),
        );
        if (source === undefined || published === undefined) return notRead;
        const lapse = yield* ownershipLapse(admission);
        if (lapse !== null) return Recheck.Waiting({ reason: lapse });
        if (!source.readItem) return notRead;
        return yield* source.readItem(admission.event, published).pipe(
          Effect.flatMap((read) => recheckRead(published, admission, read)),
          Effect.catchTag("SourceFailure", waitingAfterFailedRead),
        );
      },
      Effect.provideService(RequestCaller, "live-recheck"),
    );

    const openReason = Effect.fn("TriggerObservation.openReason")(
      function* ({ event, subscription }: TriggerAdmission) {
        if (!conditionEntries.has(event.entry)) return Option.none<string>();
        const source = sources.find((candidate) => ownsEntry(candidate, event.entry));
        const holds = yield* source?.stillHolds?.(event, subscription) ?? Effect.succeed(false);
        return holds ? Option.some("the condition is still true") : Option.none<string>();
      },
      Effect.catchTag("SourceFailure", ({ message }) =>
        Effect.succeedSome(`Cogwork could not read the item after the Run: ${message}`),
      ),
    );

    return { admit, recheck, openReason, publishedSubscriptions };
  });

export type Admit = Effect.Success<ReturnType<typeof make>>["admit"];
