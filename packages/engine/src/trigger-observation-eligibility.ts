import { keyOf, type WaitingItem, type WorkflowCatalogKey, WorkItemRef } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";

import { Coordination, type CoordinationGate, defaultClaimant } from "./coordination";
import {
  admissionIsOlder,
  admissionKey,
  oldestRevisionAdmissions,
  queuedItemOf,
  queueEntryOf,
  revisionAdvancedParks,
  sameSubscription,
  type TriggerAdmission,
  queuedAdmissionOrder,
} from "./trigger-observation-admission";
import { isConditionMatchRow } from "./trigger-observation-condition-state";
import { TriggerObservationStore } from "./trigger-observation-store";
import { failingFilterReasons, passesTriggerFilters } from "./trigger-observation-subscriptions";
import type { TriggerSource } from "./trigger-source";
import { Workflows } from "./workflow";
import { operationKeyOf } from "./workflow-run-admission";

interface AdmissionState {
  readonly admission: TriggerAdmission;
  readonly actedOn: boolean;
  readonly gate: CoordinationGate;
  readonly isUnprocessedRevision: boolean;
}

const heldOperationOf = (admission: TriggerAdmission) =>
  operationKeyOf(admission, admission.subscription.operation);

const olderFirst = (left: TriggerAdmission, right: TriggerAdmission) =>
  admissionIsOlder(left, right) ? -1 : 1;

const isOpenAndUnprocessed = ({ gate, isUnprocessedRevision }: AdmissionState) =>
  isUnprocessedRevision && Predicate.isTagged(gate, "Open");

const passesFilters = ({ admission }: AdmissionState) =>
  passesTriggerFilters(admission.subscription, admission.event);

const isOfferable = (state: AdmissionState) => isOpenAndUnprocessed(state) && passesFilters(state);

const isWaiting = (state: AdmissionState) => isOpenAndUnprocessed(state) && !passesFilters(state);

const withConditionMatches = (
  stored: ReadonlyArray<TriggerAdmission>,
  conditionMatches: ReadonlyArray<TriggerAdmission>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
) => {
  const kept = stored.filter((admission) => !isConditionMatchRow(conditionEntries)(admission));
  const keptKeys = new Set(kept.map(admissionKey));
  return [...kept, ...conditionMatches.filter((match) => !keptKeys.has(admissionKey(match)))];
};

export const make = <E>(
  sources: ReadonlyArray<TriggerSource>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
  conditionMatches: Effect.Effect<ReadonlyArray<TriggerAdmission>, E>,
) =>
  Effect.gen(function* () {
    const workflows = yield* Workflows;
    const coordination = yield* Coordination;
    const store = yield* TriggerObservationStore;
    const rejections = yield* Ref.make<ReadonlyMap<string, string>>(new Map());
    const filterNames = new Map(
      sources.flatMap(({ filters = [] }) => filters).map(({ key, name }) => [key, name]),
    );
    const waitingItemOf = ({ admission }: AdmissionState) =>
      ({
        ...queueEntryOf(admission),
        reason: failingFilterReasons(admission.subscription, admission.event, filterNames).join(", "),
      }) satisfies WaitingItem;

    const pending = Effect.fn("TriggerObservation.pending")(function* () {
      const [stored, matches] = yield* Effect.all([store.admissions, conditionMatches], { concurrency: 1 });
      return withConditionMatches(stored, matches, conditionEntries);
    });

    const wakeFollowUp = Effect.fn("TriggerObservation.wakeFollowUp")(function* (
      pending: ReadonlyArray<TriggerAdmission>,
    ) {
      const [first] = pending;
      if (first === undefined) return;
      const view = yield* coordination.read(first.event.key);
      const held = pending.flatMap((admission) => {
        const failedAtMillis = view.failedAttemptAtMillis(heldOperationOf(admission));
        return failedAtMillis === null ? [] : [{ admission, failedAtMillis }];
      });
      const woken = held.some(({ admission, failedAtMillis }) => admission.event.atMillis > failedAtMillis);
      if (!woken) return;
      const superseded = held
        .map(({ admission }) => admission)
        .toSorted(olderFirst)
        .slice(0, -1);
      yield* Effect.forEach(superseded, (admission) => store.complete(admission, "withdrawn"), {
        concurrency: 1,
        discard: true,
      });
      yield* coordination.handBack(first.event.key, { by: defaultClaimant });
    });

    const wakeFollowUps = (pending: ReadonlyArray<TriggerAdmission>) =>
      Effect.forEach(
        Map.groupBy(
          pending.filter(({ event }) => WorkItemRef.isAnyOf(["PullRequest"])(event.key)),
          ({ event }) => keyOf(event.key),
        ).values(),
        wakeFollowUp,
        { concurrency: 1, discard: true },
      );

    const advancedPast = (current: ReadonlyArray<TriggerAdmission>, admission: TriggerAdmission) =>
      coordination.read(admission.event.key).pipe(
        Effect.map((view) => {
          const canAdvance = view.park !== null && revisionAdvancedParks.has(view.park.reason._tag);
          const next = canAdvance
            ? current
                .filter((candidate) => sameSubscription(candidate, admission))
                .filter((candidate) => admissionIsOlder(admission, candidate))
                .toSorted(olderFirst)
                .at(0)
            : undefined;
          if (next === undefined) return { admission, superseded: [] };
          return { admission: next, superseded: [admission] };
        }),
      );

    const candidates = Effect.fn("TriggerObservation.candidates")(function* () {
      const [listed, current] = yield* Effect.all([workflows.list, pending()], { concurrency: 1 });
      const enabled = new Set(listed.workflows.filter(({ enabled }) => enabled).map(({ id }) => id));
      const advanced = yield* Effect.forEach(
        oldestRevisionAdmissions(current),
        (admission) => advancedPast(current, admission),
        { concurrency: 1 },
      );
      const oldest = advanced.map(({ admission }) => admission);
      return {
        superseded: advanced.flatMap(({ superseded }) => superseded),
        active: oldest.filter(({ subscription }) => enabled.has(subscription.workflow)),
        inactive: oldest.filter(({ subscription }) => !enabled.has(subscription.workflow)),
      };
    });

    const admissionStates = (active: ReadonlyArray<TriggerAdmission>) =>
      Effect.forEach(
        active,
        (admission) =>
          coordination.read(admission.event.key).pipe(
            Effect.map((view) => ({
              admission,
              actedOn: view.actedOn(admission.subscription.workflow),
              isUnprocessedRevision:
                view.revision?.processed[admission.subscription.workflow] !== admission.event.revision,
              gate: view.gate(heldOperationOf(admission), admission.event.revision),
            })),
          ),
        { concurrency: 1 },
      );

    const offerable = (states: ReadonlyArray<AdmissionState>) =>
      states
        .filter(isOfferable)
        .toSorted(queuedAdmissionOrder)
        .map(({ admission }) => admission);

    const keepLiveRejections = ({ active }: Effect.Success<ReturnType<typeof candidates>>) =>
      Ref.update(rejections, (current) => {
        const live = new Set(active.map(admissionKey));
        return new Map([...current].filter(([key]) => live.has(key)));
      });

    const settleStale = ({ superseded, inactive }: Effect.Success<ReturnType<typeof candidates>>) =>
      Effect.forEach([...superseded, ...inactive], (admission) => store.complete(admission, "withdrawn"), {
        concurrency: 1,
        discard: true,
      });

    return {
      eligible: Effect.flatMap(pending(), wakeFollowUps).pipe(
        Effect.andThen(candidates()),
        Effect.tap(settleStale),
        Effect.tap(keepLiveRejections),
        Effect.flatMap(({ active }) => admissionStates(active)),
        Effect.map(offerable),
        Effect.catchCause(() => Effect.succeed([])),
      ),
      queue: candidates().pipe(
        Effect.flatMap(({ active }) => admissionStates(active)),
        Effect.zipWith(Ref.get(rejections), (states, rejected) => {
          const reasonOf = ({ admission }: AdmissionState) => rejected.get(admissionKey(admission));
          const held = states.filter(isOfferable).flatMap((state) => {
            const reason = reasonOf(state);
            return reason === undefined
              ? []
              : [{ ...queueEntryOf(state.admission), reason } satisfies WaitingItem];
          });
          return {
            queued: offerable(states.filter((state) => reasonOf(state) === undefined)).map(queuedItemOf),
            waiting: [...states.filter(isWaiting).map(waitingItemOf), ...held],
          };
        }),
      ),
      recordRejection: (admission: TriggerAdmission, reason: string) =>
        Ref.update(rejections, (current) => new Map(current).set(admissionKey(admission), reason)),
      clearRejection: (admission: TriggerAdmission) =>
        Ref.update(rejections, (current) => {
          const key = admissionKey(admission);
          return new Map([...current].filter(([rejected]) => rejected !== key));
        }),
    };
  });
