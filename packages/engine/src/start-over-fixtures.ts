import {
  keyOf,
  LineageId,
  RunId,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkflowId,
  WorkItemId,
  type WorkItemKey,
  WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as SqlClient from "effect/sql/SqlClient";
import * as Struct from "effect/Struct";

import { layer as coordinationLayer } from "./coordination-control-store";
import * as DaemonEventBus from "./daemon-event-bus";
import { decodeBranchName, recordedManagerLayer, workspaceWith, worktreePath } from "./git/worktree-fixtures";
import { IssueTracker, type IssueTrackerError } from "./issue-tracker/issue-tracker";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import * as RunControl from "./run-control";
import { RunLedger } from "./run-ledger";
import { layerMemory as runLedgerLayer, record } from "./run-ledger-fixtures";
import { emptyService, SourceControlProvider } from "./source-control";
import { runCriticalCaller } from "./testing/request-caller";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";
import { TriggerObservation } from "./triggers/trigger-observation";
import { controlStoreTriggerObservationStoreLayer } from "./triggers/trigger-observation-store";
import { controlStoreLayer as actionPlanStoreLayer } from "./workflow-action-plan-store";
import { controlStoreLayer as artifactStoreLayer } from "./workflow-artifact-store";
import { WorkflowRun } from "./workflow-run";

export const workspace = WorkspaceId.make("workspace");
export const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") });
export const otherIssue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#2") });
export const pullRequest = WorkItemRef.cases.PullRequest.make({ workspace, number: 3 });
export const slackMessage = WorkItemRef.cases.SlackMessage.make({ team: "T1", channel: "C1", ts: "1.2" });
export const operation = { workflow: "workflow", operation: "implement" };

export const coordinationTables = [
  "trigger_admissions",
  "coordination_source_revisions",
  "coordination_claim_events",
  "coordination_attempts",
  "coordination_parks",
  "coordination_handbacks",
  "coordination_stacked_on",
  "coordination_items",
];
const itemTables = [...coordinationTables, "workflow_action_plans"];

export const itemBranch = decodeBranchName("1-start-over");
export const earlierBranch = decodeBranchName("1-earlier");
const registeredWorkspace = workspaceWith();

export const itemGit = {
  worktrees: [itemBranch, earlierBranch].map((branch) => ({ path: worktreePath(branch), branch })),
  localBranches: [itemBranch, earlierBranch],
  remoteBranches: [itemBranch],
  divergence: { ahead: 2, behind: 1 },
};

const itemPullRequest = {
  number: 5,
  url: "https://github.com/colonylabs/cogwork/pull/5",
  headBranch: itemBranch,
  baseBranch: "main",
};

export const pullRequestArtifact = (
  kind: WorkflowActionArtifact["kind"],
  {
    number = itemPullRequest.number,
    item = issue,
    publication,
  }: {
    readonly number?: number;
    readonly item?: WorkItemRef;
    readonly publication?: WorkflowActionArtifact["publication"];
  } = {},
) =>
  WorkflowActionArtifact.make({
    kind,
    workspace,
    issue: WorkItemId.make(`#${number}`),
    url: `https://github.com/colonylabs/cogwork/pull/${number}`,
    origin: WorkflowActionOrigin.make({
      item: keyOf(item),
      workflow: WorkflowId.make("workflow"),
      attempt: RunId.make("run-1"),
      writeKey: `write-${kind}-${number}-${keyOf(item)}`,
      lineage: { root: LineageId.make(keyOf(item)), parent: null, hop: 0 },
    }),
    publication,
  });

export class SourceControlCalls extends Context.Service<SourceControlCalls, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/start-over-fixtures/SourceControlCalls",
) {
  static readonly layer = Layer.effect(SourceControlCalls, Ref.make<ReadonlyArray<string>>([]));
}

const sourceControlLayer = (closeFailure: IssueTrackerError | null) =>
  Layer.effect(
    SourceControlProvider,
    Effect.map(SourceControlCalls, (calls) => ({
      ...emptyService,
      resolvePullRequest: () => Ref.modify(calls, (all) => [itemPullRequest, [...all, "resolve"]]),
      closePullRequest: (_workspace, pullRequest, comment) =>
        closeFailure === null
          ? Ref.update(calls, (all) => [...all, `close #${pullRequest.number}: ${comment}`])
          : Effect.fail(closeFailure),
      deleteRemoteBranch: (_workspace, branch) => Ref.update(calls, (all) => [...all, `delete ${branch}`]),
    })),
  ).pipe(Layer.provideMerge(SourceControlCalls.layer));

export class ParkNoticeDeletes extends Context.Service<ParkNoticeDeletes, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/start-over-fixtures/ParkNoticeDeletes",
) {
  static readonly layer = Layer.effect(ParkNoticeDeletes, Ref.make<ReadonlyArray<string>>([]));
}

const issueTrackerLayer = (deleteFailure: IssueTrackerError | null) =>
  Layer.unwrap(
    Effect.map(ParkNoticeDeletes, (deletes) =>
      Layer.mock(IssueTracker, {
        deleteParkNotices: (_workspace, itemId) =>
          deleteFailure === null
            ? Ref.update(deletes, (all) => [...all, itemId])
            : Effect.fail(deleteFailure),
      }),
    ),
  ).pipe(Layer.provideMerge(ParkNoticeDeletes.layer));

export class MemoryStartOvers extends Context.Service<MemoryStartOvers, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/start-over-fixtures/MemoryStartOvers",
) {
  static readonly layer = Layer.effect(MemoryStartOvers, Ref.make<ReadonlyArray<string>>([]));
}

const memoryHoldersLayer = Layer.unwrap(
  Effect.map(MemoryStartOvers, (startOvers) =>
    Layer.merge(
      Layer.succeed(
        TriggerObservation,
        Struct.assign(TriggerObservation.defaultValue(), {
          startOver: <E, R>(item: WorkItemRef, deleteRecords: Effect.Effect<void, E, R>) =>
            deleteRecords.pipe(
              Effect.andThen(Ref.update(startOvers, (all) => [...all, `Trigger observation ${keyOf(item)}`])),
            ),
        }),
      ),
      Layer.succeed(
        WorkflowRun,
        Struct.assign(WorkflowRun.defaultValue(), {
          startOver: (item: WorkItemKey) =>
            Ref.update(startOvers, (all) => [...all, `Workflow runner ${item}`]),
        }),
      ),
    ),
  ),
);

export const layerWith = (
  git: Parameters<typeof recordedManagerLayer>[0],
  closeFailure: IssueTrackerError | null = null,
  parkNoticeFailure: IssueTrackerError | null = null,
) =>
  Layer.mergeAll(
    Layer.mergeAll(
      actionPlanStoreLayer,
      artifactStoreLayer,
      coordinationLayer,
      controlStoreTriggerObservationStoreLayer,
    ).pipe(Layer.provideMerge(temporaryControlStoreLayer)),
    runLedgerLayer,
    RunControl.layer,
    Layer.succeed(
      WorkspaceRegistry,
      readOnlyRegistry({
        workspaces: [{ ...registeredWorkspace, config: { ...registeredWorkspace.config, id: workspace } }],
        failures: [],
      }),
    ),
    recordedManagerLayer(git),
    runCriticalCaller,
    sourceControlLayer(closeFailure),
    issueTrackerLayer(parkNoticeFailure),
    DaemonEventBus.layer,
    memoryHoldersLayer.pipe(Layer.provideMerge(MemoryStartOvers.layer)),
  );

export const testLayer = layerWith(itemGit);

export const runOf = (ref: WorkItemRef, id: string, over: Parameters<typeof record>[2] = {}) =>
  record(id, 1000, { workspace, workItem: WorkItemId.make(keyOf(ref)), ...over });

export const runCountOf = (ref: WorkItemRef) =>
  Effect.flatMap(RunLedger, (ledger) => ledger.runsForItem(workspace, WorkItemId.make(keyOf(ref)))).pipe(
    Effect.map((runs) => runs.length),
  );

export const startActiveRun = Effect.fn("test.startActiveRun")(function* (
  ref: WorkItemRef,
  onInterrupt: Effect.Effect<void> = Effect.void,
) {
  const run = runOf(ref, `${keyOf(ref)}-active`);
  const started = yield* Deferred.make<void>();
  const held = yield* Deferred.make<void>();
  yield* (yield* RunLedger).insertRun(run);
  const fiber = yield* (yield* RunControl.RunControl)
    .run(
      run.id,
      Deferred.succeed(started, undefined).pipe(
        Effect.andThen(Deferred.await(held)),
        Effect.onInterrupt(() => onInterrupt),
      ),
    )
    .pipe(Effect.forkChild({ startImmediately: true }));
  yield* Deferred.await(started);
  return fiber;
});

export const lineageOf = (ref: WorkItemRef) => ({ root: LineageId.make(keyOf(ref)), parent: null, hop: 0 });

export const rowCounts = Effect.fn("test.rowCounts")(function* (
  ref: WorkItemRef,
  tables: ReadonlyArray<string> = itemTables,
) {
  const sql = yield* SqlClient.SqlClient;
  const counts = yield* Effect.forEach(
    tables,
    (table) =>
      sql<{ readonly count: number }>`
      SELECT COUNT(*) AS count FROM ${sql(table)} WHERE work_item = ${keyOf(ref)}
    `.pipe(Effect.map((rows) => [table, rows[0]?.count ?? 0] as const)),
    { concurrency: 1 },
  );
  return Object.fromEntries(counts);
});

export const seededCoordinationCounts = {
  trigger_admissions: 1,
  coordination_source_revisions: 1,
  coordination_claim_events: 2,
  coordination_attempts: 1,
  coordination_parks: 1,
  coordination_handbacks: 1,
  coordination_stacked_on: 1,
  coordination_items: 1,
};
export const seededCounts = { ...seededCoordinationCounts, workflow_action_plans: 1 };

export const emptyCounts = Object.fromEntries(itemTables.map((table) => [table, 0]));
