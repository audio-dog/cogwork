import {
  keyOf,
  WorkflowCatalogKey,
  type WorkflowDocument,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";

import { Coordination, type CoordinationView } from "../coordination";
import { IssueTracker, type TrackerItem } from "../issue-tracker";
import type { RegisteredWorkspace } from "../projects/projector";
import { WorkspaceRegistry } from "../projects/registry-service";
import { RequestCaller } from "../request-budget";
import { Workflows } from "../workflow";
import { providerPollInterval, providerSubject } from "./provider-trigger-source";
import { admissionKey, type TriggerAdmissionWithoutProse } from "./trigger-observation-admission";
import { AssigneeGate, layer as assigneeGateLayer } from "./trigger-observation-assignees";
import { TriggerObservationStore } from "./trigger-observation-store";
import {
  SourceFailure,
  type SweepCandidate,
  type TriggerReadPort,
  type TriggerSubscription,
} from "./trigger-source";

const sweepKey = WorkflowCatalogKey.make("schedule.sweep");

const trackerSystems = ["github", "linear"] as const;

const trackerSystemsOf = (document: WorkflowDocument | null) =>
  new Set(
    document?.operations.flatMap(({ transitions }) =>
      transitions.flatMap(({ actions }) =>
        actions.flatMap(({ entry }) => trackerSystems.filter((system) => entry.startsWith(`${system}.`))),
      ),
    ) ?? [],
  );

const subscriptionParameter = (subscription: TriggerSubscription, id: string) =>
  subscription.parameters.find((parameter) => parameter.id === id)?.value;

const sweepFailure = (error: Error | string) =>
  new SourceFailure({
    source: "clock",
    reason: "unavailable",
    retryAfterMillis: null,
    message: Predicate.isString(error) ? error : error.message,
  });

const servesSystems = (systems: ReadonlySet<string>, trackerType: string) =>
  systems.size === 0 || trackerSystems.some((system) => systems.has(system) && trackerType === system);

const withSweepTime = (times: ReadonlyMap<string, number>, admission: TriggerAdmissionWithoutProse) => {
  const item = keyOf(admission.event.key);
  return new Map(times).set(item, Math.max(times.get(item) ?? 0, admission.event.atMillis));
};

const withLatestAdmission = (
  items: ReadonlyMap<string, TriggerAdmissionWithoutProse>,
  admission: TriggerAdmissionWithoutProse,
) => {
  const item = keyOf(admission.event.key);
  const current = items.get(item);
  return current === undefined || current.event.atMillis < admission.event.atMillis
    ? new Map(items).set(item, admission)
    : items;
};

const workflowCandidateOf = (
  admission: TriggerAdmissionWithoutProse,
  view: CoordinationView,
  state: string,
  sweptAt: ReadonlyMap<string, number>,
  loadWorkContext: SweepCandidate["loadWorkContext"],
): ReadonlyArray<SweepCandidate> =>
  state === "parked" && view.park !== null
    ? [
        {
          key: admission.event.key,
          workspace: admission.event.workspace,
          subject: admission.event.subject,
          lastTouchedAtMillis: Math.max(
            admission.event.atMillis,
            view.park.atMillis,
            sweptAt.get(keyOf(admission.event.key)) ?? 0,
          ),
          loadWorkContext,
          pullRequest: admission.event.pullRequest,
        },
      ]
    : [];

export class SweepReadPort extends Context.Service<SweepReadPort, TriggerReadPort>()(
  "@cogwork/engine/triggers/trigger-observation-sweep/SweepReadPort",
) {}

export const make = Effect.gen(function* () {
  const workflows = yield* Workflows;
  const coordination = yield* Coordination;
  const store = yield* TriggerObservationStore;
  const tracker = yield* IssueTracker;
  const registry = yield* WorkspaceRegistry;
  const assigneeGate = yield* AssigneeGate;
  const assigneeGateUnansweredUntil = yield* Ref.make<ReadonlyMap<WorkspaceId | null, number>>(new Map());

  const lastSweepTimes = Effect.fn("TriggerObservation.lastSweepTimes")(function* (
    subscription: TriggerSubscription,
  ) {
    const admissions = yield* Effect.all([store.admissions, store.processed], { concurrency: 1 }).pipe(
      Effect.map((all) => all.flat()),
    );
    return admissions
      .filter(
        (admission) =>
          admission.event.entry === sweepKey &&
          admission.subscription.workflow === subscription.workflow &&
          admission.subscription.trigger === subscription.trigger,
      )
      .reduce(withSweepTime, new Map<string, number>());
  });

  const readItemView = (workspace: RegisteredWorkspace) => (item: TrackerItem) => {
    const key = WorkItemRef.cases.Issue.make({ workspace: workspace.config.id, id: item.id });
    return Effect.map(coordination.read(key), (view) => ({ item, key, view, workspace }));
  };

  type ListedItem = Effect.Success<ReturnType<ReturnType<typeof readItemView>>>;

  const trackerCandidatesOf =
    (tickInstant: number, state: string, sweptAt: ReadonlyMap<string, number>) =>
    ({ item, key, view, workspace }: ListedItem): ReadonlyArray<SweepCandidate> => {
      const matchesState = state === "parked" ? view.park !== null : (item.states ?? []).includes(state);
      if (!matchesState) return [];
      const lastTouchedAtMillis = Math.max(
        item.lastTouchedAtMillis ?? tickInstant,
        view.park?.atMillis ?? 0,
        sweptAt.get(keyOf(key)) ?? 0,
      );
      return [
        {
          key,
          workspace: workspace.config.id,
          subject: providerSubject(item.title, item.url),
          lastTouchedAtMillis,
          loadWorkContext: tracker
            .readProse(workspace, item.id)
            .pipe(Effect.mapError(sweepFailure), Effect.provideService(RequestCaller, "maintenance")),
          assignees: item.assignees,
        },
      ];
    };

  const trackerSweepCandidates = Effect.fn("TriggerObservation.trackerSweepCandidates")(function* (
    subscription: TriggerSubscription,
    tickInstant: number,
    state: string,
    sweptAt: ReadonlyMap<string, number>,
  ) {
    const registryState = yield* registry.state;
    const listedWorkflows = yield* workflows.list;
    const document =
      listedWorkflows.workflows.find(({ id }) => id === subscription.workflow)?.publishedCopy ?? null;
    const systems = trackerSystemsOf(document);
    const workspaces = registryState.workspaces.filter(
      ({ config }) =>
        subscription.workspaces.includes(config.id) && servesSystems(systems, config.issueTracker.type),
    );
    const listed = yield* Effect.forEach(
      workspaces,
      (workspace) =>
        tracker
          .observe(workspace)
          .pipe(
            Effect.flatMap((items) => Effect.forEach(items, readItemView(workspace), { concurrency: 1 })),
          ),
      { concurrency: 1 },
    );
    return listed.flat().flatMap(trackerCandidatesOf(tickInstant, state, sweptAt));
  });

  const workflowSweepCandidates = Effect.fn("TriggerObservation.workflowSweepCandidates")(function* (
    subscription: TriggerSubscription,
    state: string,
    sweptAt: ReadonlyMap<string, number>,
  ) {
    const pending = yield* store.admissions;
    const pendingWorkContexts = new Map(
      pending.map((admission) => [admissionKey(admission), Effect.sync(() => admission.event.workContext)]),
    );
    const loadWorkContext = (admission: TriggerAdmissionWithoutProse) =>
      pendingWorkContexts.get(admissionKey(admission)) ??
      store.workContextOf(admission).pipe(Effect.mapError(sweepFailure));
    const latest = [...pending, ...(yield* store.processed)]
      .filter(
        (admission) =>
          admission.subscription.workflow === subscription.workflow &&
          admission.event.entry !== sweepKey &&
          !WorkItemRef.guards.Issue(admission.event.key),
      )
      .reduce(withLatestAdmission, new Map<string, TriggerAdmissionWithoutProse>());
    return yield* Effect.forEach(
      [...latest.values()],
      (admission) =>
        Effect.map(coordination.read(admission.event.key), (view) =>
          workflowCandidateOf(admission, view, state, sweptAt, loadWorkContext(admission)),
        ),
      { concurrency: 1 },
    ).pipe(Effect.map((candidates) => candidates.flat()));
  });

  const sweep = Effect.fn("TriggerObservation.sweep")(function* (
    subscription: TriggerSubscription,
    tickInstant: number,
  ) {
    const source = subscriptionParameter(subscription, "source");
    const state = subscriptionParameter(subscription, "state");
    if (state === undefined) return yield* sweepFailure("Sweep state is missing");
    const sweptAt = yield* lastSweepTimes(subscription);
    const reader = [
      {
        source: "trackers",
        read: () => trackerSweepCandidates(subscription, tickInstant, state, sweptAt),
      },
      {
        source: "workflow",
        read: () => workflowSweepCandidates(subscription, state, sweptAt),
      },
    ].find((candidate) => candidate.source === source);
    if (reader === undefined) return yield* sweepFailure("Sweep source is invalid");
    return yield* reader.read();
  });
  const leaveAssigneeGateUnanswered = Effect.fn("TriggerObservation.leaveAssigneeGateUnanswered")(function* (
    workspace: WorkspaceId | null,
  ) {
    const failedAt = yield* Clock.currentTimeMillis;
    yield* Ref.update(assigneeGateUnansweredUntil, (until) =>
      new Map(until).set(workspace, failedAt + Duration.toMillis(providerPollInterval)),
    );
  });
  const canPassAssigneeGate = Effect.fn("TriggerObservation.canPassAssigneeGate")(function* (
    item: Parameters<TriggerReadPort["canPassAssigneeGate"]>[0],
  ) {
    const now = yield* Clock.currentTimeMillis;
    const unansweredUntil = (yield* Ref.get(assigneeGateUnansweredUntil)).get(item.workspace) ?? 0;
    if (now < unansweredUntil) return true;
    return yield* assigneeGate.canPassAssigneeGate(item).pipe(
      Effect.tapError(() => leaveAssigneeGateUnanswered(item.workspace)),
      Effect.orElseSucceed(() => true),
      Effect.provideService(RequestCaller, "trigger-poll"),
    );
  });
  const sweepReadPort: TriggerReadPort = {
    sweep: (subscription, tickInstant) =>
      sweep(subscription, tickInstant).pipe(
        Effect.mapError(sweepFailure),
        Effect.provideService(RequestCaller, "maintenance"),
      ),
    canPassAssigneeGate,
  };
  return sweepReadPort;
});

export const layer = Layer.effect(SweepReadPort, make).pipe(Layer.provideMerge(assigneeGateLayer));
