import { type Cause, WorkflowCatalogKey, type WorkItemId, type WorkspaceId } from "@cogwork/contracts";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import {
  emptyTriggerRead,
  type IssueTrackerService,
  type ListedTrackerItem,
  type TrackerProse,
} from "./issue-tracker";
import type { RegisteredWorkspace, RegistryState } from "./projector";
import {
  catchUpParameter,
  catchUpSince,
  conditionEntryKeys,
  filterFailureReasons,
  isolateProviderItemRead,
  issueNotBlockedFilter,
  labelsReadEveryPoll,
  liveParameter,
  makeProviderPollingStream,
  type ProviderPollCheckpoint,
  parameterValue,
  passedFilters,
  providerCursorAfterRead,
  providerModifiedSinceGraceMillis,
  providerSubject,
  recheckIssue,
  sourceFailure,
  triggerEntry,
  workspaceOptionReader,
  workspaceSubscriptions,
} from "./provider-trigger-source";
import {
  Recheck,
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
  | "listLabels"
>;

const catalogKey = Schema.decodeSync(WorkflowCatalogKey);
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

export const trackerTriggerFilters = (system: TrackerSystem) => [issueNotBlockedFilter(system).entry];

const unknownCause: Cause = { _tag: "Unknown" };

const workContextOf = (prose: TrackerProse) => ({
  body: prose.body,
  comments: prose.comments.map(({ author, authorAssociation, body, createdAtMillis }) => ({
    author,
    authorAssociation,
    body,
    createdAtMillis,
  })),
});

const uniqueItems = (items: ReadonlyArray<ListedTrackerItem>) => [
  ...new Map(items.map((item) => [item.id, item])).values(),
];

type TargetCursors = ReadonlyMap<string, number>;

const modifiedSinceLowerBound = (
  cursor: number | undefined,
  occurrences: ReadonlyArray<TriggerSubscription>,
  now: number,
) => {
  const earliestCatchUp = Math.min(
    ...occurrences.map(({ parameters, catchUp }) => catchUpSince(parameters, catchUp?.since ?? now, now)),
  );
  return Math.max(cursor ?? 0, earliestCatchUp) - providerModifiedSinceGraceMillis;
};

export const makeTrackerTriggerSource = (
  system: TrackerSystem,
  issueTracker: TrackerReads,
  registry: Effect.Effect<RegistryState>,
  artifacts: WorkflowArtifactStoreService | null,
): TriggerSource => {
  const issueHasLabelKey = issueHasLabelKeyOf(system);
  const newCommentKey = newCommentKeyOf(system);
  const issueFilters = [issueNotBlockedFilter(system)];
  const entries = trackerTriggerEntries(system);
  const conditionEntries = conditionEntryKeys(entries);
  const pollingStream = makeProviderPollingStream<TargetCursors>(system);

  const originCause = (workspace: WorkspaceId, id: WorkItemId) =>
    artifacts === null
      ? Effect.succeed(unknownCause)
      : artifacts.origin(workspace, id).pipe(
          Effect.map((origin): Cause =>
            origin === null
              ? unknownCause
              : { _tag: "Cogwork", origin: origin.item, lineage: origin.lineage },
          ),
          Effect.catch((error) =>
            Effect.logWarning("Workflow artifact origin read failed", { error }).pipe(
              Effect.map(() => unknownCause),
            ),
          ),
        );

  const eventsForItem = Effect.fn("TrackerTriggerSource.eventsForItem")(function* (
    workspace: RegisteredWorkspace,
    selected: ReadonlyArray<TriggerSubscription>,
    item: ListedTrackerItem,
    now: number,
  ) {
    const matching = selected.flatMap((subscription) => {
      const label = parameterValue(subscription.parameters, "label");
      return label !== undefined && item.labels.includes(label) ? [{ subscription, label }] : [];
    });
    if (!item.open || matching.length === 0) return [];
    const workspaceId = workspace.config.id;
    const prose = yield* issueTracker.readTriggerProse(workspace, item.id);
    const cause = yield* originCause(workspaceId, item.id);
    const shared = {
      key: { _tag: "Issue", workspace: workspaceId, id: item.id },
      workspace: workspaceId,
      priority: item.priority,
      passes: passedFilters(issueFilters, item),
      failureReasons: filterFailureReasons(issueFilters, item),
      subject: providerSubject(item.title, item.url),
      workContext: workContextOf(prose),
    } as const;
    const conditionLabels = new Set(
      matching.flatMap(({ subscription, label }) => (subscription.entry === issueHasLabelKey ? [label] : [])),
    );
    const labelEvents = yield* Effect.forEach(conditionLabels, (label) =>
      Effect.map(issueTracker.labelAppliedAt(workspace, item.id, label), (appliedAt) => {
        const atMillis = appliedAt ?? item.createdAtMillis;
        return {
          ...shared,
          revision: `label:${label}:${atMillis}`,
          cause,
          atMillis,
          entry: issueHasLabelKey,
          parameters: [{ id: "label", value: label }],
        } satisfies TriggerEvent;
      }),
    );
    const commentEvents = matching.flatMap(({ subscription, label }) => {
      if (subscription.entry !== newCommentKey) return [];
      const cutoff = catchUpSince(subscription.parameters, subscription.catchUp?.since ?? now, now);
      return prose.comments
        .filter((comment) => comment.authoredByPerson && comment.createdAtMillis > cutoff)
        .map(
          (comment) =>
            ({
              ...shared,
              revision: `comment:${comment.id}:label:${label}`,
              cause: { _tag: "Person" },
              atMillis: comment.createdAtMillis,
              entry: newCommentKey,
              target: { workflow: subscription.workflow, trigger: subscription.trigger },
              parameters: [{ id: "label", value: label }],
            }) satisfies TriggerEvent,
        );
    });
    return [...labelEvents, ...commentEvents];
  });

  const readWorkspace = Effect.fn("TrackerTriggerSource.readWorkspace")(function* (
    cursors: TargetCursors,
    subscriptions: ReadonlyArray<TriggerSubscription>,
    workspace: RegisteredWorkspace,
    now: number,
  ) {
    const workspaceId = workspace.config.id;
    const selected = workspaceSubscriptions(workspaceId, subscriptions);
    if (selected.length === 0) return { events: [], cursors, failures: [], workspace: workspaceId };
    const occurrences = selected.filter(({ entry }) => !conditionEntries.has(entry));
    const [changed, labelled] = yield* Effect.all([
      occurrences.length === 0
        ? Effect.succeed(emptyTriggerRead)
        : issueTracker.openItemsChangedSince(workspace, (target) =>
            modifiedSinceLowerBound(cursors.get(target), occurrences, now),
          ),
      Effect.forEach(labelsReadEveryPoll(conditionEntries, selected), (label) =>
        issueTracker.openItemsWithLabel(workspace, label),
      ),
    ]);
    const triggerReads = [changed, ...labelled];
    const items = triggerReads.flatMap(({ targets }) => targets.flatMap((target) => target.items));
    const events = yield* Effect.forEach(uniqueItems(items), (item) =>
      isolateProviderItemRead(
        { source: system, workspace: workspaceId, item: item.id },
        eventsForItem(workspace, selected, item, now),
      ),
    );
    return {
      events: events.flat(),
      cursors: new Map([
        ...cursors,
        ...changed.targets.map(
          ({ target }) => [target, providerCursorAfterRead(cursors.get(target), now)] as const,
        ),
      ]),
      failures: triggerReads.flatMap(({ failures }) =>
        failures.map(({ target, error }) => `${target}: ${error.message} (workspace ${workspaceId})`),
      ),
      workspace: workspaceId,
    };
  });

  const read = Effect.fn("TrackerTriggerSource.read")(function* (
    subscriptions: ReadonlyArray<TriggerSubscription>,
    checkpoint: ProviderPollCheckpoint<TargetCursors>,
    reportHealth: TriggerHealthReport | undefined,
  ) {
    const now = yield* Clock.currentTimeMillis;
    const state = yield* registry;
    const workspaces = state.workspaces.filter(({ config }) => config.issueTracker.type === system);
    const reads = yield* Effect.forEach(workspaces, (workspace) =>
      readWorkspace(checkpoint.cursors.get(workspace.config.id) ?? new Map(), subscriptions, workspace, now),
    );
    const failures = [...new Set(reads.flatMap(({ failures }) => failures))];
    yield* reportHealth?.(failures.length === 0 ? null : failures.join("; ")) ?? Effect.void;
    return {
      events: reads.flatMap(({ events }) => events),
      cursors: new Map([
        ...checkpoint.cursors,
        ...reads.map(({ workspace, cursors }) => [workspace, cursors] as const),
      ]),
    };
  });

  const recheck = Effect.fn("TrackerTriggerSource.recheck")(function* (
    event: TriggerEvent,
    subscription: TriggerSubscription,
  ) {
    if (event.key._tag !== "Issue") return Recheck.Matches();
    const { id, workspace } = event.key;
    const registered = (yield* registry).workspaces.find(({ config }) => config.id === workspace);
    if (!registered) return Recheck.Matches();
    const item = yield* issueTracker
      .readItem(registered, id)
      .pipe(Effect.mapError((error) => sourceFailure(system, error)));
    if (item === null) return Recheck.Ended({ reason: `${id} no longer exists` });
    return recheckIssue(issueFilters, subscription, { id, open: item.open, labels: item.labels, item });
  });

  return {
    id: system,
    entries,
    filters: trackerTriggerFilters(system),
    availability: () => Effect.succeed({ _tag: "Available" }),
    options: [
      { system, readers: { label: workspaceOptionReader(system, registry, issueTracker.listLabels) } },
    ],
    observe: (subscriptions, _readPort, reportHealth) =>
      pollingStream((checkpoint) => read(subscriptions, checkpoint, reportHealth)),
    recheck,
  };
};
