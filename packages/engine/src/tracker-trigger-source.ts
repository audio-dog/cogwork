import {
  Cause,
  type ControlStoreFailure,
  keyOf,
  type WorkflowActionOrigin,
  WorkflowAvailability,
  WorkflowCatalogKey,
  type WorkItemId,
  WorkItemRef,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import {
  emptyTriggerRead,
  type IssueTrackerError,
  type IssueTrackerService,
  type ListedTrackerItem,
  providerWorkContext,
  type TrackerProse,
  type TrackerTargetRead,
} from "./issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "./projector";
import {
  itemReportOf,
  type ProviderPollCheckpoint,
  providerPollingStream,
  type WorkspaceConditions,
} from "./provider-polling-stream";
import {
  catchUpParameter,
  catchUpSince,
  conditionEntryKeys,
  filterVerdictsOf,
  isolateProviderItemRead,
  blockersHaveOpenPullRequestsFilter,
  issueEndReason,
  issueNotBlockedFilter,
  labelsReadEveryPoll,
  liveParameter,
  parameterValue,
  providerCursorAfterRead,
  providerSubject,
  sourceFailure,
  triggerEntry,
  workspaceOptionReader,
  workspaceSubscriptions,
} from "./provider-trigger-source";
import type { OpenPullRequest, SourceControlProviderService } from "./source-control";
import type { StackSelection } from "./stack-selection";
import {
  emptyPollState,
  type ItemReads,
  knownBlockerIds,
  labelTimeOf,
  modifiedSinceLowerBound,
  settled,
  unchangedReads,
  type WorkspacePollState,
} from "./tracker-trigger-source-poll-state";
import { type BlockerReads, stackSelectionOf } from "./tracker-trigger-source-stack";
import {
  ConditionState,
  filterResultsOf,
  healthMessageOf,
  ItemRead,
  SourceFailure,
  type TriggerEvent,
  type TriggerHealthReport,
  type TriggerSource,
  type TriggerSubscription,
} from "./trigger-source";
import type { WorkflowArtifactStoreService } from "./workflow-artifact-store";

type TrackerSystem = "github" | "linear";
type TrackerReads = Pick<
  IssueTrackerService,
  | "openItemsChangedSince"
  | "openItemsWithLabel"
  | "readItem"
  | "readTriggerProse"
  | "labelAppliedAt"
  | "openBlockerIds"
  | "listLabels"
>;
type OpenPullRequestsRead = SourceControlProviderService["openPullRequests"];

const catalogKey = (key: string) => WorkflowCatalogKey.make(key);
const issueHasLabelKeyOf = (system: TrackerSystem) => catalogKey(`${system}.issue-has-label`);
const newCommentKeyOf = (system: TrackerSystem) => catalogKey(`${system}.new-comment-from-person`);

export const trackerTriggerEntries = (system: TrackerSystem) => [
  triggerEntry(issueHasLabelKeyOf(system), "Issue has label", system, "issue", "condition", [
    liveParameter("label"),
  ]),
  triggerEntry(newCommentKeyOf(system), "New comment from a person", system, "issue", "occurrence", [
    liveParameter("label"),
    catchUpParameter,
  ]),
];

export const trackerTriggerFilters = (system: TrackerSystem) => [
  issueNotBlockedFilter(system).entry,
  blockersHaveOpenPullRequestsFilter(system).entry,
];

const unknownCause = Cause.cases.Unknown.make({});

const causeOf = (origin: WorkflowActionOrigin | null): Cause =>
  origin === null ? unknownCause : Cause.cases.Cogwork.make({ origin: origin.item, lineage: origin.lineage });

const unknownCauseAfterWarning = (error: ControlStoreFailure) =>
  Effect.logWarning("Workflow artifact origin read failed", { error }).pipe(Effect.as(unknownCause));

const workContextOf = (prose: TrackerProse) => providerWorkContext(prose.body, prose.comments);

const issueRef = (workspace: WorkspaceId, id: WorkItemId) => WorkItemRef.cases.Issue.make({ workspace, id });

const uniqueItems = (items: ReadonlyArray<ListedTrackerItem>) => [
  ...new Map(items.map((item) => [item.id, item])).values(),
];

export const trackerTriggerSourceOf = (
  system: TrackerSystem,
  issueTracker: TrackerReads,
  openPullRequests: OpenPullRequestsRead,
  registry: Effect.Effect<RegistryState>,
  artifacts: WorkflowArtifactStoreService | null,
): TriggerSource => {
  const issueHasLabelKey = issueHasLabelKeyOf(system);
  const newCommentKey = newCommentKeyOf(system);
  const issueFilters = [issueNotBlockedFilter(system)];
  const stackFilter = blockersHaveOpenPullRequestsFilter(system);
  const namesStackFilter = ({ filters }: TriggerSubscription) => filters.includes(stackFilter.entry.key);
  const filtersOf = (reads: BlockerReads, stackSelection: StackSelection | undefined) => [
    ...filterVerdictsOf(issueFilters, reads),
    ...(stackSelection === undefined ? [] : filterVerdictsOf([stackFilter], stackSelection)),
  ];
  const entries = trackerTriggerEntries(system);
  const conditionEntries = conditionEntryKeys(entries);
  const pollingStream = providerPollingStream<WorkspacePollState>(system);

  const originCause = (workspace: WorkspaceId, id: WorkItemId) =>
    (artifacts?.origin(workspace, id) ?? Effect.succeed(null)).pipe(
      Effect.map(causeOf),
      Effect.catch(unknownCauseAfterWarning),
    );

  const readBlockerIds = (workspace: RegisteredWorkspace, id: WorkItemId) =>
    Effect.catchTag(issueTracker.openBlockerIds(workspace, id), "IssueTrackerError", (error) =>
      Effect.logWarning("open blocker read failed; the blockers stay unnamed", {
        source: system,
        workspace: workspace.config.id,
        item: id,
        message: error.message,
      }).pipe(Effect.as(undefined)),
    );

  const blockerIdsOf = Effect.fn("TrackerTriggerSource.blockerIdsOf")(function* (
    workspace: RegisteredWorkspace,
    item: ListedTrackerItem,
    kept: ItemReads | undefined,
  ) {
    return knownBlockerIds(item, kept) ?? (yield* readBlockerIds(workspace, item.id));
  });

  const readPullRequests = (workspace: RegisteredWorkspace) =>
    Effect.suspend(() => openPullRequests(workspace)).pipe(
      Effect.tapError((error) =>
        Effect.logWarning("open pull request read failed; blocked items wait", {
          source: system,
          workspace: workspace.config.id,
          message: error.message,
        }),
      ),
    );

  const readWithStackOf = Effect.fn("TrackerTriggerSource.readWithStackOf")(function* (
    workspace: RegisteredWorkspace,
    item: ListedTrackerItem,
  ) {
    const openBlockerIds = yield* blockerIdsOf(workspace, item, undefined);
    const named = { openBlockers: item.openBlockers, openBlockerIds };
    const stackSelection = yield* stackSelectionOf(workspace, named, readPullRequests(workspace));
    return { filters: filtersOf(named, stackSelection), stackSelection };
  });

  const itemReads = Effect.fn("TrackerTriggerSource.itemReads")(function* (
    workspace: RegisteredWorkspace,
    item: ListedTrackerItem,
    conditionLabels: ReadonlySet<string>,
    readsComments: boolean,
    kept: ItemReads | undefined,
    now: number,
  ) {
    const prose = readsComments
      ? (kept?.prose ?? (yield* issueTracker.readTriggerProse(workspace, item.id)))
      : null;
    const readLabelAppliedAt = (label: string) =>
      Effect.map(
        issueTracker.labelAppliedAt(workspace, item.id, label),
        (appliedAt) => [label, labelTimeOf(item, appliedAt, now)] as const,
      );
    const labelEntry = (label: string) => {
      const keptAt = kept?.labelAppliedAt.get(label);
      if (keptAt !== undefined) return Effect.succeed([label, keptAt] as const);
      return readLabelAppliedAt(label);
    };
    const labelAppliedAt = yield* Effect.forEach(conditionLabels, labelEntry, { concurrency: 1 });
    const openBlockerIds = yield* blockerIdsOf(workspace, item, kept);
    return {
      changedAtMillis: item.changedAtMillis,
      prose,
      labelAppliedAt: new Map(labelAppliedAt),
      openBlockers: item.openBlockers,
      openBlockerIds,
    } satisfies ItemReads;
  });

  const observeItem = Effect.fn("TrackerTriggerSource.observeItem")(function* (
    workspace: RegisteredWorkspace,
    selected: ReadonlyArray<TriggerSubscription>,
    item: ListedTrackerItem,
    kept: ItemReads | undefined,
    pullRequests: Effect.Effect<ReadonlyArray<OpenPullRequest>, IssueTrackerError>,
    now: number,
  ) {
    const labelMatch = (subscription: TriggerSubscription) => {
      const label = parameterValue(subscription.parameters, "label");
      return label !== undefined && item.labels.includes(label) ? [{ subscription, label }] : [];
    };
    const matching = selected.flatMap(labelMatch);
    if (!item.open || matching.length === 0) return [];
    const workspaceId = workspace.config.id;
    const conditionLabels = new Set(
      matching.flatMap(({ subscription, label }) => (subscription.entry === issueHasLabelKey ? [label] : [])),
    );
    const readsComments = matching.some(({ subscription }) => subscription.entry === newCommentKey);
    const reads = yield* itemReads(
      workspace,
      item,
      conditionLabels,
      readsComments,
      unchangedReads(kept, item),
      now,
    );
    const described = {
      key: issueRef(workspaceId, item.id),
      workspace: workspaceId,
      priority: item.priority,
      subject: providerSubject(item.title, item.url),
      assignees: item.assignees,
    } as const;
    const stackSelection = matching.some(({ subscription }) => namesStackFilter(subscription))
      ? yield* stackSelectionOf(workspace, reads, pullRequests)
      : undefined;
    const filters = filtersOf(reads, stackSelection);
    const { passes, failureReasons } = filterResultsOf(filters);
    const shared = { ...described, passes, failureReasons } as const;
    const cause = yield* originCause(workspaceId, item.id);
    const conditions = Option.all(
      [...reads.labelAppliedAt].map(([label, appliedAt]) =>
        Option.map(appliedAt, (atMillis) => ({
          entry: issueHasLabelKey,
          parameters: [{ id: "label", value: label }],
          revision: `label:${label}:${atMillis}`,
          cause,
          atMillis,
        })),
      ),
    );
    const stackFields = stackSelection === undefined ? {} : { stackSelection };
    const state = Option.map(conditions, (dated) =>
      ConditionState.make({ ...described, conditions: dated, filters, ...stackFields }),
    );
    const commentEventsOf = ({ subscription, label }: (typeof matching)[number]) => {
      if (subscription.entry !== newCommentKey) return [];
      const cutoff = catchUpSince(subscription.parameters, subscription.catchUp?.since ?? now, now);
      return (reads.prose?.comments ?? [])
        .filter((comment) => comment.authoredByPerson && comment.createdAtMillis > cutoff)
        .map(
          (comment) =>
            ({
              ...shared,
              revision: `comment:${comment.id}:label:${label}`,
              cause: Cause.cases.Person.make({}),
              atMillis: comment.createdAtMillis,
              entry: newCommentKey,
              target: { workflow: subscription.workflow, trigger: subscription.trigger },
              parameters: [{ id: "label", value: label }],
            }) satisfies TriggerEvent,
        );
    };
    const commentEvents = matching.flatMap(commentEventsOf);
    return [{ id: item.id, reads, state, events: commentEvents }];
  });

  const readWorkspace = Effect.fn("TrackerTriggerSource.readWorkspace")(function* (
    state: WorkspacePollState,
    subscriptions: ReadonlyArray<TriggerSubscription>,
    workspace: RegisteredWorkspace,
    now: number,
  ) {
    const workspaceId = workspace.config.id;
    const cursors = state.targets;
    const selected = workspaceSubscriptions(workspaceId, subscriptions);
    if (selected.length === 0) {
      const unread: WorkspacePollState = { ...state, kept: new Map() };
      const conditions: WorkspaceConditions = { workspace: workspaceId, states: [], unread: new Set() };
      return { events: [], conditions, state: unread, failures: [], workspace: workspaceId };
    }
    const occurrences = selected.filter(({ entry }) => !conditionEntries.has(entry));
    const [changed, labelled] = yield* Effect.all(
      [
        occurrences.length === 0
          ? Effect.succeed({ ...emptyTriggerRead })
          : issueTracker.openItemsChangedSince(workspace, (target) =>
              modifiedSinceLowerBound(cursors.get(target), occurrences, now),
            ),
        Effect.forEach(
          labelsReadEveryPoll(conditionEntries, selected),
          (label) => issueTracker.openItemsWithLabel(workspace, label),
          { concurrency: 1 },
        ),
      ],
      { concurrency: 1 },
    );
    const triggerReads = [changed, ...labelled];
    const items = uniqueItems(
      triggerReads.flatMap(({ targets }) => targets.flatMap((target) => target.items)),
    );
    const pullRequests = yield* Effect.cached(readPullRequests(workspace));
    const [observed, itemFailures] = Arr.separate(
      yield* Effect.forEach(
        items,
        (item) =>
          isolateProviderItemRead(
            { source: system, workspace: workspaceId, item: item.id },
            observeItem(workspace, selected, item, state.kept.get(item.id), pullRequests, now),
          ),
        { concurrency: 1 },
      ),
    );
    const observations = observed.flat();
    const failedItems = new Set(itemFailures.map(({ item }) => item));
    const readEveryItem = ({ items: listed }: TrackerTargetRead) =>
      !listed.some(({ id }) => failedItems.has(id));
    const next: WorkspacePollState = {
      targets: new Map([
        ...cursors,
        ...changed.targets
          .filter(readEveryItem)
          .map(({ target }) => [target, providerCursorAfterRead(cursors.get(target), now)] as const),
      ]),
      kept: new Map(
        observations.flatMap(({ id, reads }) => (settled(reads, now) ? [[id, reads] as const] : [])),
      ),
    };
    const isLabelledReadIncomplete = labelled.some(({ failures }) => failures.length > 0);
    const undatedItems = new Set(observations.flatMap(({ id, state }) => (Option.isNone(state) ? [id] : [])));
    const isUnread = ({ id }: ListedTrackerItem) => failedItems.has(id) || undatedItems.has(id);
    const conditions: WorkspaceConditions = {
      workspace: workspaceId,
      states: observations.flatMap(({ state }) =>
        Option.toArray(Option.filter(state, ({ conditions }) => conditions.length > 0)),
      ),
      unread: isLabelledReadIncomplete
        ? "every item"
        : new Set(items.filter(isUnread).map(({ id }) => keyOf(issueRef(workspaceId, id)))),
    };
    return {
      events: observations.flatMap(({ events }) => events),
      conditions,
      state: next,
      failures: [
        ...triggerReads.flatMap(({ failures }) =>
          failures.map(({ target, error }) => `${target}: ${error.message} (workspace ${workspaceId})`),
        ),
        ...itemFailures.map(({ message }) => message),
      ],
      workspace: workspaceId,
    };
  });

  const read = Effect.fn("TrackerTriggerSource.read")(function* (
    subscriptions: ReadonlyArray<TriggerSubscription>,
    checkpoint: ProviderPollCheckpoint<WorkspacePollState>,
    reportHealth: TriggerHealthReport | undefined,
  ) {
    const now = yield* Clock.currentTimeMillis;
    const state = yield* registry;
    const workspaces = state.workspaces.filter(({ config }) => config.issueTracker.type === system);
    const reads = yield* Effect.forEach(
      workspaces,
      (workspace) =>
        readWorkspace(
          checkpoint.cursors.get(workspace.config.id) ?? emptyPollState,
          subscriptions,
          workspace,
          now,
        ),
      { concurrency: 1 },
    );
    const failures = [...new Set(reads.flatMap(({ failures }) => failures))];
    yield* reportHealth?.(healthMessageOf(failures)) ?? Effect.void;
    return {
      events: reads.flatMap(({ events }) => events),
      conditions: reads.map(({ conditions }) => conditions),
      cursors: new Map([
        ...checkpoint.cursors,
        ...reads.map(({ workspace, state }) => [workspace, state] as const),
      ]),
    };
  });

  const readItemReport = Effect.fn("TrackerTriggerSource.readItemReport")(function* (
    subscriptions: ReadonlyArray<TriggerSubscription>,
    ref: WorkItemRef,
  ) {
    if (!WorkItemRef.guards.Issue(ref)) return Option.none();
    const workspaces = (yield* registry).workspaces;
    const workspace = workspaces.find(({ config }) => config.id === ref.workspace);
    const selected = workspaceSubscriptions(ref.workspace, subscriptions);
    if (workspace?.config.issueTracker.type !== system || selected.length === 0) return Option.none();
    const item = yield* issueTracker.readItem(workspace, ref.id);
    if (item === null) return itemReportOf(ref.workspace, []);
    const now = yield* Clock.currentTimeMillis;
    const observed = yield* observeItem(
      workspace,
      selected,
      item,
      undefined,
      readPullRequests(workspace),
      now,
    );
    const dated = Option.all(
      observed.map(({ state, events }) => Option.map(state, (dated) => ({ state: dated, events }))),
    );
    return Option.flatMap(dated, (reports) => itemReportOf(ref.workspace, reports));
  });

  const unreadable = (message: string) =>
    Effect.fail(
      new SourceFailure({ source: system, reason: "unavailable", retryAfterMillis: null, message }),
    );

  const readItem = Effect.fn("TrackerTriggerSource.readItem")(function* (
    event: TriggerEvent,
    subscription: TriggerSubscription,
  ) {
    if (!WorkItemRef.isAnyOf(["Issue"])(event.key))
      return yield* unreadable(`${keyOf(event.key)} is not an issue`);
    const { id, workspace } = event.key;
    const registered = (yield* registry).workspaces.find(({ config }) => config.id === workspace);
    if (!registered) return yield* unreadable(`${workspace} is not a registered Workspace`);
    const readFailure = (error: IssueTrackerError) => sourceFailure(system, error);
    const item = yield* issueTracker.readItem(registered, id).pipe(Effect.mapError(readFailure));
    if (item === null) return ItemRead.Ended({ reason: `${id} no longer exists` });
    const endReason = issueEndReason(subscription, { id, open: item.open, labels: item.labels });
    if (endReason !== null) return ItemRead.Ended({ reason: endReason });
    const prose = yield* issueTracker.readTriggerProse(registered, id).pipe(Effect.mapError(readFailure));
    const read = namesStackFilter(subscription)
      ? yield* readWithStackOf(registered, item)
      : { filters: filtersOf(item, undefined) };
    yield* pollingStream.refreshFilters(keyOf(event.key), read.filters);
    return ItemRead.Current({ ...read, workContext: workContextOf(prose) });
  });

  return {
    id: system,
    entries,
    filters: trackerTriggerFilters(system),
    availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
    options: [
      { system, readers: { label: workspaceOptionReader(system, registry, issueTracker.listLabels) } },
    ],
    observe: (subscriptions, _readPort, reportHealth) =>
      pollingStream.observe(
        (checkpoint) => read(subscriptions, checkpoint, reportHealth),
        (item) => readItemReport(subscriptions, item),
      ),
    readItem,
    startOver: pollingStream.startOver,
    readNow: pollingStream.readNow,
  };
};
