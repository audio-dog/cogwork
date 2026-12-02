import {
  keyOf,
  LineageId,
  RunId,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkflowActionPlan,
  WorkflowId,
  WorkItemId,
  type WorkItemRef,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as SqlClient from "effect/sql/SqlClient";
import * as Struct from "effect/Struct";

import { makeControlStoreCoordination } from "./coordination-control-store";
import * as DaemonEventBus from "./daemon-event-bus";
import { IssueTracker, type IssueTrackerError } from "./issue-tracker";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import * as RunControl from "./run-control";
import { RunLedger } from "./run-ledger";
import { layerMemory as runLedgerLayer, record } from "./run-ledger-fixtures";
import { emptyService, SourceControlProvider } from "./source-control";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";
import { plan } from "./workflow-action-plan-fixtures";
import {
  controlStoreLayer as actionPlanStoreLayer,
  WorkflowActionPlanStore,
} from "./workflow-action-plan-store";
import { memoryLayer as artifactStoreLayer } from "./workflow-artifact-store";
import { decodeBranchName, recordedManagerLayer, workspaceWith, worktreePath } from "./worktree-fixtures";

export const workspace = WorkspaceId.make("workspace");
export const issue = { _tag: "Issue", workspace, id: WorkItemId.make("#1") } as const satisfies WorkItemRef;
export const otherIssue = {
  _tag: "Issue",
  workspace,
  id: WorkItemId.make("#2"),
} as const satisfies WorkItemRef;
export const pullRequest = { _tag: "PullRequest", workspace, number: 3 } as const satisfies WorkItemRef;
export const slackMessage = {
  _tag: "SlackMessage",
  team: "T1",
  channel: "C1",
  ts: "1.2",
} as const satisfies WorkItemRef;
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
  }: { readonly number?: number; readonly item?: WorkItemRef } = {},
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

export const layerWith = (
  git: Parameters<typeof recordedManagerLayer>[0],
  closeFailure: IssueTrackerError | null = null,
  parkNoticeFailure: IssueTrackerError | null = null,
) =>
  Layer.mergeAll(
    actionPlanStoreLayer.pipe(Layer.provideMerge(temporaryControlStoreLayer)),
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
    artifactStoreLayer,
    sourceControlLayer(closeFailure),
    issueTrackerLayer(parkNoticeFailure),
    DaemonEventBus.layer,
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
  yield* (yield* RunLedger).insertRun(run);
  const fiber = yield* (yield* RunControl.RunControl)
    .run(
      run.id,
      Deferred.succeed(started, undefined).pipe(
        Effect.andThen(Effect.never),
        Effect.onInterrupt(() => onInterrupt),
      ),
    )
    .pipe(Effect.forkChild({ startImmediately: true }));
  yield* Deferred.await(started);
  return fiber;
});

export const lineageOf = (ref: WorkItemRef) => ({ root: LineageId.make(keyOf(ref)), parent: null, hop: 0 });

export const seed = Effect.fn("test.seed")(function* (ref: WorkItemRef) {
  const sql = yield* SqlClient.SqlClient;
  const coordination = yield* makeControlStoreCoordination;
  const plans = yield* WorkflowActionPlanStore;
  const key = keyOf(ref);
  const lineage = lineageOf(ref);
  yield* coordination.observe(ref, "revision-1", { _tag: "Unknown" });
  const claim = yield* coordination.claim(ref, {
    operation,
    lineage,
    stackedOn: { pullRequest: 4, headBranch: decodeBranchName("4-below"), stack: null },
  });
  yield* coordination.recordAttempt(ref, { operation, outcome: "failed", lineage });
  yield* coordination.release(ref, claim);
  yield* coordination.park(ref, { _tag: "Stuck", summary: "blocked" }, operation);
  yield* coordination.handBack(ref, { by: "person" });
  yield* sql`
    INSERT INTO trigger_admissions (work_item, revision, payload)
    VALUES (${key}, 'revision-1', '{"subscription":{"workflow":"workflow","trigger":"label"}}')
  `;
  yield* plans.create(WorkflowActionPlan.make(Struct.assign(plan([]), { item: key })));
  yield* (yield* RunLedger).insertRun(
    runOf(ref, `${key}-run`, { branch: itemBranch, status: "failed", endedAtMillis: 2000 }),
  );
});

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
