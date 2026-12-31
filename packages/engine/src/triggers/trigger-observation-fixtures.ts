import {
  Cause,
  IssueTrackerType,
  keyOf,
  LineageId,
  localOwnerId,
  WorkflowAvailability,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowId,
  WorkflowNodeId,
  type WorkflowRecord,
  WorkflowWorkspaceSelection,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { Coordination, type CoordinationService, fold } from "../coordination";
import { DaemonEventBus, type DaemonEventBusService, make as makeDaemonEventBus } from "../daemon-event-bus";
import {
  emptyLayer as emptyIssueTrackerLayer,
  IssueTracker,
  type IssueTrackerError,
  type IssueTrackerService,
  type TrackerItem,
} from "../issue-tracker";
import type { RegisteredWorkspace, WorkspaceIssueTrackerBinding } from "../projects/projector";
import {
  readOnlyRegistry,
  WorkspaceRegistry,
  type WorkspaceRegistryService,
} from "../projects/registry-service";
import { scriptedSource } from "../testing/scripted-source";
import { Workflows, type WorkflowsService } from "../workflow";
import { clockEntries } from "./clock-source";
import { make } from "./trigger-observation";
import type { TriggerAdmissionWithoutProse } from "./trigger-observation-admission";
import {
  memoryTriggerObservationStoreLayer,
  TriggerObservationStore,
  type TriggerObservationStoreService,
} from "./trigger-observation-store";
import { layer as sweepReadPortLayer } from "./trigger-observation-sweep";
import {
  ConditionState,
  type SourceFailure,
  type TriggerEvent,
  type TriggerSource,
  type TriggerSourceId,
  TriggerSources,
  type TriggerSubscription,
} from "./trigger-source";

export const observationServicesLayer = sweepReadPortLayer;

export const workflowId = WorkflowId.make("daily-summary");
export const otherWorkflowId = WorkflowId.make("other-workflow");
export const triggerId = WorkflowNodeId.make("schedule");
export const entry = WorkflowCatalogKey.make("schedule.daily");
export const issueHasLabelKey = WorkflowCatalogKey.make("github.issue-has-label");
export const scheduleParameters = [
  { id: "hour", value: "0" },
  { id: "minute", value: "0" },
  { id: "zone", value: "UTC" },
];
export const scheduledInstant = Date.UTC(2025, 0, 1);
export const document = WorkflowDocument.make({
  name: "Daily summary",
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [] }),
  triggers: [
    {
      id: triggerId,
      entry,
      parameters: scheduleParameters,
      filters: [],
      start: WorkflowNodeId.make("summarize"),
    },
  ],
  operations: [],
});

export const record = (enabled: boolean, publishedCopy = document): WorkflowRecord => ({
  id: workflowId,
  principal: localOwnerId,
  workingCopy: publishedCopy,
  workingRevision: 1,
  publishedCopy,
  publishedRevision: 1,
  enabled,
  diagnostics: [],
  readiness: [],
});

export const workItem = WorkItemRef.cases.ScheduleInstant.make({
  workflow: workflowId,
  instantMillis: scheduledInstant,
});
export const event = {
  key: workItem,
  revision: String(scheduledInstant),
  cause: Cause.cases.Unknown.make({}),
  atMillis: scheduledInstant,
  entry,
  workspace: null,
} as const;
export const lineage = { root: LineageId.make(keyOf(workItem)), parent: null, hop: 0 } as const;

export const subscription: TriggerSubscription = {
  workflow: workflowId,
  trigger: triggerId,
  operation: WorkflowNodeId.make("summarize"),
  entry,
  parameters: scheduleParameters,
  filters: [],
  workspaces: [],
  catchUp: { since: 0 },
};
export const selectedWorkspaceId = WorkspaceId.make("selected");
export const selectedWorkspace: RegisteredWorkspace = {
  source: "test",
  contributions: [],
  config: WorkspaceConfig.make({
    id: selectedWorkspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/selected",
    issueTracker: {
      type: IssueTrackerType.make("github"),
      connectionId: "unbound",
      assigneeAllowlist: ["owner"],
    },
    linearHistory: false,
  }),
};
export const ungatedWorkspace: RegisteredWorkspace = {
  ...selectedWorkspace,
  config: WorkspaceConfig.make({
    id: selectedWorkspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/selected",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};
export const selectedDocument = WorkflowDocument.make({
  ...document,
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [selectedWorkspaceId] }),
});
export const selectedIssueId = WorkItemId.make("#1");
export const selectedEvent = {
  ...event,
  key: WorkItemRef.cases.Issue.make({ workspace: selectedWorkspaceId, id: selectedIssueId }),
  workspace: selectedWorkspaceId,
  revision: "issue-1",
  assignees: ["owner"],
} as const;
export const selectedTrackerItem: TrackerItem = {
  id: selectedIssueId,
  title: "Selected issue",
  url: "https://github.com/acme/example/issues/1",
  assignees: ["owner"],
  openBlockers: 0,
  priority: "medium",
};

export const notBlockedKey = WorkflowCatalogKey.make("github.issue-not-blocked");
export const labelParameters = [{ id: "label", value: "ready-for-agent" }];
export const notBlockedLabelDocument = (triggerEntry: WorkflowCatalogKey) =>
  Schema.decodeEffect(WorkflowDocument)({
    ...selectedDocument,
    triggers: [
      {
        id: triggerId,
        entry: triggerEntry,
        parameters: labelParameters,
        filters: [{ entry: notBlockedKey }],
        start: subscription.operation,
      },
    ],
  });
export const labelledIssueEvent = (id: WorkItemId, atMillis: number) =>
  ({
    ...selectedEvent,
    key: WorkItemRef.cases.Issue.make({ workspace: selectedWorkspaceId, id }),
    entry: issueHasLabelKey,
    revision: `label:ready-for-agent:${atMillis}`,
    atMillis,
    parameters: labelParameters,
  }) satisfies TriggerEvent;

export const notBlockedVerdict = (holds: boolean, reason: string | null = null) => [
  { filter: notBlockedKey, holds, reason },
];

export const conditionStateOf = (
  { key, workspace, assignees, entry, parameters, revision, cause, atMillis }: TriggerEvent,
  filters: ConditionState["filters"] = [],
) =>
  ConditionState.make({
    key,
    workspace,
    assignees: assignees ?? [],
    conditions: [{ entry, parameters: parameters ?? [], revision, cause, atMillis }],
    filters,
  });

interface WorkspaceObservationOptions {
  readonly assignees?: (itemId: WorkItemId) => Effect.Effect<ReadonlyArray<string>, IssueTrackerError>;
  readonly observedItems?:
    | ReadonlyArray<TrackerItem>
    | Effect.Effect<ReadonlyArray<TrackerItem>, IssueTrackerError>;
  readonly workspace?: RegisteredWorkspace;
  readonly store?: TriggerObservationStoreService;
  readonly document?: WorkflowDocument;
  readonly source?: { readonly id: TriggerSourceId; readonly entries: TriggerSource["entries"] };
  readonly sources?: ReadonlyArray<TriggerSource>;
  readonly coordination?: CoordinationService;
  readonly registry?: WorkspaceRegistryService;
}

interface ObservationServices {
  readonly workflows: WorkflowsService;
  readonly coordination: CoordinationService;
  readonly sources: ReadonlyArray<TriggerSource>;
  readonly store: TriggerObservationStoreService;
  readonly bus: DaemonEventBusService;
  readonly tracker: IssueTrackerService;
  readonly registry: WorkspaceRegistryService;
}

export const observationWith = (services: ObservationServices) =>
  make.pipe(
    Effect.provide(observationServicesLayer),
    Effect.provideService(Workflows, services.workflows),
    Effect.provideService(Coordination, services.coordination),
    Effect.provideService(TriggerSources, services.sources),
    Effect.provideService(TriggerObservationStore, services.store),
    Effect.provideService(DaemonEventBus, services.bus),
    Effect.provideService(IssueTracker, services.tracker),
    Effect.provideService(WorkspaceRegistry, services.registry),
  );

const observedItemsOf = (observedItems: WorkspaceObservationOptions["observedItems"]) => {
  if (observedItems === undefined) return Effect.die("the assignee gate read the whole Workspace");
  return Effect.isEffect(observedItems) ? observedItems : Exit.succeed(observedItems);
};

const workspaceObservation = Effect.fn("TriggerObservationTest.makeWorkspaceObservation")(function* (
  options: WorkspaceObservationOptions,
) {
  const current = yield* Ref.make(record(true, options.document ?? selectedDocument));
  const observed = yield* Ref.make(0);
  const sourceRevision = yield* Ref.make<string | null>(null);
  const assigneeReads = yield* Ref.make<ReadonlyArray<WorkItemId>>([]);
  const scripted = yield* scriptedSource(
    options.source?.id ?? "clock",
    options.source?.entries ?? clockEntries,
  );
  const memoryStore = yield* TriggerObservationStore;
  const store = options.store ?? memoryStore;
  const bus = yield* makeDaemonEventBus;
  const readAssignees = options.assignees ?? (() => Effect.succeed(["owner"]));
  const tracker = {
    ...(yield* IssueTracker),
    observe: () => observedItemsOf(options.observedItems),
    assignees: (_workspace: WorkspaceIssueTrackerBinding, itemId: WorkItemId) =>
      Ref.update(assigneeReads, (reads) => [...reads, itemId]).pipe(Effect.andThen(readAssignees(itemId))),
  };
  const coordination =
    options.coordination ??
    coordinationService(Effect.orDie(memoryStore.processed), observed, sourceRevision);
  const observation = yield* observationWith({
    workflows: workflowService(current),
    coordination,
    sources: options.sources ?? [scripted.source],
    store,
    bus,
    tracker,
    registry:
      options.registry ??
      readOnlyRegistry({ workspaces: [options.workspace ?? selectedWorkspace], failures: [] }),
  });
  yield* Effect.yieldNow;
  yield* observation.refresh;
  return { observation, scripted, assigneeReads, observed, coordination, store, current };
});

export const makeWorkspaceObservation = (options: WorkspaceObservationOptions = {}) =>
  workspaceObservation(options).pipe(
    Effect.provide(Layer.merge(memoryTriggerObservationStoreLayer, emptyIssueTrackerLayer)),
  );

export const observeLineage = Effect.fn("TriggerObservationTest.observeLineage")(function* (
  cause: TriggerEvent["cause"],
) {
  const { observation, scripted } = yield* makeWorkspaceObservation();
  const changed = yield* observation.changes.pipe(
    Stream.take(1),
    Stream.runCollect,
    Effect.forkChild({ startImmediately: true }),
  );
  yield* scripted.emit({ ...selectedEvent, cause });
  yield* Fiber.join(changed);
  return (yield* observation.eligible)[0]?.lineage;
});

export const granolaEntry = WorkflowCatalogKey.make("granola.note-generated");
export const granolaEditedEntry = WorkflowCatalogKey.make("granola.note-edited");
export const granolaTriggers = ["first", "second"].map((id) => ({
  id: WorkflowNodeId.make(id),
  entry: granolaEntry,
  parameters: [],
  filters: [],
  start: WorkflowNodeId.make(`${id}-operation`),
}));
export const granolaDocument = WorkflowDocument.make({
  name: "Granola",
  workspaces: WorkflowWorkspaceSelection.cases.Listed.make({ workspaces: [] }),
  triggers: granolaTriggers,
  operations: [],
});

export const workflowService = (current: Ref.Ref<WorkflowRecord>): WorkflowsService => ({
  create: () => Effect.die("unused"),
  edit: () => Effect.die("unused"),
  publish: () => Effect.die("unused"),
  switch: () => Effect.die("unused"),
  delete: () => Effect.die("unused"),
  list: Effect.map(Ref.get(current), (workflow) => ({ workflows: [workflow], unreadable: [] })),
  get: () => Effect.die("unused"),
  validate: () => Effect.succeed([]),
  catalog: Effect.die("unused"),
  templates: Effect.succeed([]),
  listOptions: () => Effect.succeed([]),
});

export const processedRevisions = (processed: ReadonlyArray<TriggerAdmissionWithoutProse>) =>
  Object.fromEntries(processed.map(({ subscription, event }) => [subscription.workflow, event.revision]));

export const coordinationService = (
  processed: Effect.Effect<ReadonlyArray<TriggerAdmissionWithoutProse>>,
  observed: Ref.Ref<number>,
  sourceRevision: Ref.Ref<string | null>,
): CoordinationService => ({
  fold,
  stackedOnIn: () => Effect.die("unused"),
  activeClaimsByUs: Effect.die("unused"),
  read: () =>
    Effect.all([processed, Ref.get(sourceRevision)], { concurrency: 1 }).pipe(
      Effect.map(([admissions, observedRevision]) =>
        fold(
          {
            claim: null,
            attempts: [],
            handbacks: [],
            parks: [],
            revision: {
              observed: observedRevision ?? event.revision,
              processed: processedRevisions(admissions),
            },
          },
          "cogwork",
          0,
        ),
      ),
    ),
  claim: () => Effect.die("unused"),
  release: () => Effect.die("unused"),
  recordAttempt: () => Effect.die("unused"),
  park: () => Effect.die("unused"),
  handBack: () => Effect.die("unused"),
  observe: (_ref, revision) =>
    Ref.update(observed, (count) => count + 1).pipe(
      Effect.andThen(
        Ref.modify(
          sourceRevision,
          (current) => [current === revision ? "redelivered" : "moved", revision] as const,
        ),
      ),
    ),
  startOver: () => Ref.set(sourceRevision, null),
  recordStackedOnClosed: () => Effect.die("unused"),
  clearStackedOnClosed: () => Effect.die("unused"),
  recordStackedOnMerged: () => Effect.die("unused"),
});

const failOnFirstStart = (failure: SourceFailure) => (count: number) =>
  count === 1 ? Stream.fail(failure) : Stream.never;

export const sourceFailingOnce = (starts: Ref.Ref<number>, failure: SourceFailure): TriggerSource => ({
  id: "clock",
  entries: clockEntries,
  availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
  observe: (subscriptions) =>
    subscriptions.length === 0
      ? Stream.empty
      : Stream.unwrap(
          Ref.updateAndGet(starts, (count) => count + 1).pipe(Effect.map(failOnFirstStart(failure))),
        ),
});
