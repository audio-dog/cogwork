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
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as SqlClient from "effect/sql/SqlClient";
import * as Struct from "effect/Struct";
import { TestClock } from "effect/testing";

import { makeControlStoreCoordination } from "./coordination-control-store";
import * as DaemonEventBus from "./daemon-event-bus";
import { GitError } from "./git";
import { IssueTracker, IssueTrackerError } from "./issue-tracker";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import * as RunControl from "./run-control";
import { RunLedger } from "./run-ledger";
import { layerMemory as runLedgerLayer, record } from "./run-ledger-fixtures";
import { emptyService, SourceControlProvider } from "./source-control";
import { previewStartOver, startOver } from "./start-over";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";
import { plan } from "./workflow-action-plan-fixtures";
import {
  controlStoreLayer as actionPlanStoreLayer,
  WorkflowActionPlanStore,
} from "./workflow-action-plan-store";
import { memoryLayer as artifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";
import {
  decodeBranchName,
  recordedManagerLayer,
  WorktreeRecorder,
  workspaceWith,
  worktreePath,
} from "./worktree-fixtures";

const workspace = WorkspaceId.make("workspace");
const issue = { _tag: "Issue", workspace, id: WorkItemId.make("#1") } as const satisfies WorkItemRef;
const otherIssue = { _tag: "Issue", workspace, id: WorkItemId.make("#2") } as const satisfies WorkItemRef;
const pullRequest = { _tag: "PullRequest", workspace, number: 3 } as const satisfies WorkItemRef;
const slackMessage = {
  _tag: "SlackMessage",
  team: "T1",
  channel: "C1",
  ts: "1.2",
} as const satisfies WorkItemRef;
const operation = { workflow: "workflow", operation: "implement" };

const coordinationTables = [
  "trigger_admissions",
  "coordination_source_revisions",
  "coordination_claim_events",
  "coordination_attempts",
  "coordination_parks",
  "coordination_handbacks",
  "coordination_items",
];
const itemTables = [...coordinationTables, "workflow_action_plans"];

const itemBranch = decodeBranchName("1-start-over");
const earlierBranch = decodeBranchName("1-earlier");
const registeredWorkspace = workspaceWith();

const itemGit = {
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

const pullRequestArtifact = (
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

class SourceControlCalls extends Context.Service<SourceControlCalls, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/start-over.test/SourceControlCalls",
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

class ParkNoticeDeletes extends Context.Service<ParkNoticeDeletes, Ref.Ref<ReadonlyArray<string>>>()(
  "@cogwork/engine/start-over.test/ParkNoticeDeletes",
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

const layerWith = (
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

const testLayer = layerWith(itemGit);

const runOf = (ref: WorkItemRef, id: string, over: Parameters<typeof record>[2] = {}) =>
  record(id, 1000, { workspace, workItem: WorkItemId.make(keyOf(ref)), ...over });

const runCountOf = (ref: WorkItemRef) =>
  Effect.flatMap(RunLedger, (ledger) => ledger.runsForItem(workspace, WorkItemId.make(keyOf(ref)))).pipe(
    Effect.map((runs) => runs.length),
  );

const startActiveRun = Effect.fn("test.startActiveRun")(function* (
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

const lineageOf = (ref: WorkItemRef) => ({ root: LineageId.make(keyOf(ref)), parent: null, hop: 0 });

const seed = Effect.fn("test.seed")(function* (ref: WorkItemRef) {
  const sql = yield* SqlClient.SqlClient;
  const coordination = yield* makeControlStoreCoordination;
  const plans = yield* WorkflowActionPlanStore;
  const key = keyOf(ref);
  const lineage = lineageOf(ref);
  yield* coordination.observe(ref, "revision-1", { _tag: "Unknown" });
  const claim = yield* coordination.claim(ref, { operation, lineage });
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

const rowCounts = Effect.fn("test.rowCounts")(function* (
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

const seededCoordinationCounts = {
  trigger_admissions: 1,
  coordination_source_revisions: 1,
  coordination_claim_events: 2,
  coordination_attempts: 1,
  coordination_parks: 1,
  coordination_handbacks: 1,
  coordination_items: 1,
};
const seededCounts = { ...seededCoordinationCounts, workflow_action_plans: 1 };
const refusalOf = (item: WorkItemRef) =>
  startOver({ item }).pipe(
    Effect.flip,
    Effect.orElseSucceed(() => null),
  );

const emptyCounts = Object.fromEntries(itemTables.map((table) => [table, 0]));

describe("startOver", () => {
  it.effect.each([
    { item: issue, deletedBranches: [itemBranch], parkNoticeDeletes: [issue.id] },
    { item: pullRequest, deletedBranches: [], parkNoticeDeletes: [] },
  ])(
    "deletes the $item._tag's records, Runs, park notices, and the local branches it owns, keeps other items, and announces the start over",
    ({ item, deletedBranches, parkNoticeDeletes }) =>
      Effect.gen(function* () {
        yield* seed(item);
        yield* seed(otherIssue);
        const events = yield* (yield* DaemonEventBus.DaemonEventBus).subscribe();

        yield* startOver({ item });

        assert.deepStrictEqual(yield* rowCounts(item), emptyCounts);
        assert.deepStrictEqual(yield* rowCounts(otherIssue), seededCounts);
        assert.strictEqual(yield* runCountOf(item), 0);
        assert.strictEqual(yield* runCountOf(otherIssue), 1);
        assert.deepStrictEqual(yield* PubSub.takeUpTo(events, 10), [
          { _tag: "ItemStartedOver", workspace, workItem: WorkItemId.make(keyOf(item)), emittedAtMillis: 0 },
        ]);
        assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), deletedBranches);
        assert.deepStrictEqual(yield* Ref.get(yield* ParkNoticeDeletes), parkNoticeDeletes);
        const coordination = yield* makeControlStoreCoordination;
        assert.strictEqual(yield* coordination.observe(item, "revision-1", { _tag: "Unknown" }), "moved");
        assert.strictEqual((yield* coordination.read(item)).gate(operation)._tag, "Open");
      }).pipe(Effect.provide(testLayer)),
  );

  it.effect("refuses an item that is not a tracker issue or pull request and deletes nothing", () =>
    Effect.gen(function* () {
      yield* seed(slackMessage);

      const error = yield* refusalOf(slackMessage);

      assert.strictEqual(error?._tag === "StartOverRefused" && error.reason, "not-a-tracker-item");
      assert.deepStrictEqual(yield* rowCounts(slackMessage), seededCounts);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("refuses while a Run holds the item's claim, deletes nothing, and announces nothing", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      const coordination = yield* makeControlStoreCoordination;
      yield* coordination.claim(issue, { operation, lineage: lineageOf(issue) });
      const events = yield* (yield* DaemonEventBus.DaemonEventBus).subscribe();

      const error = yield* refusalOf(issue);

      assert.strictEqual(error?._tag === "StartOverRefused" && error.reason, "run-active");
      assert.deepStrictEqual(yield* PubSub.takeUpTo(events, 10), []);
      assert.deepStrictEqual(yield* rowCounts(issue), { ...seededCounts, coordination_claim_events: 3 });
      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), []);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("deletes no coordination record when the action plans cannot be deleted", () =>
    Effect.gen(function* () {
      const sql = yield* SqlClient.SqlClient;
      yield* seed(issue);
      yield* sql`DROP TABLE workflow_action_plans`;

      const error = yield* Effect.flip(startOver({ item: issue }));

      assert.strictEqual(error._tag, "ControlStoreFailure");
      assert.deepStrictEqual(yield* rowCounts(issue, coordinationTables), seededCoordinationCounts);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("stops the item's active Run, waits for its claim release, and deletes the item's records", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      const coordination = yield* makeControlStoreCoordination;
      const claim = yield* coordination.claim(issue, { operation, lineage: lineageOf(issue) });
      const run = yield* startActiveRun(issue);
      yield* Fiber.await(run).pipe(
        Effect.andThen(Effect.sleep("100 millis")),
        Effect.andThen(coordination.release(issue, claim)),
        Effect.forkChild({ startImmediately: true }),
      );

      const startingOver = yield* refusalOf(issue).pipe(Effect.forkChild({ startImmediately: true }));
      yield* TestClock.adjust("1 second");

      assert.isNull(yield* Fiber.join(startingOver));
      const exit = run.pollUnsafe();
      assert.isTrue(exit !== undefined && Exit.hasInterrupts(exit));
      assert.deepStrictEqual(yield* rowCounts(issue), emptyCounts);
      assert.strictEqual(yield* runCountOf(issue), 0);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("refuses and deletes nothing when the active Run does not stop before the deadline", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      const release = yield* Deferred.make<void>();
      yield* startActiveRun(issue, Deferred.await(release));

      const refusing = yield* refusalOf(issue).pipe(Effect.forkChild({ startImmediately: true }));
      yield* TestClock.adjust("5 seconds");
      const error = yield* Fiber.join(refusing);
      yield* Deferred.succeed(release, undefined);

      assert.match(error?.message ?? "", /did not stop in 5 seconds/);
      assert.deepStrictEqual(yield* rowCounts(issue), seededCounts);
      assert.strictEqual(yield* runCountOf(issue), 2);
      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), []);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("removes the worktree and local branch of the item's latest Run with a branch", () =>
    Effect.gen(function* () {
      const ledger = yield* RunLedger;
      yield* ledger.insertRun(runOf(issue, "earlier-run", { branch: earlierBranch, startedAtMillis: 500 }));
      yield* ledger.insertRun(runOf(issue, "latest-run", { branch: itemBranch, startedAtMillis: 900 }));
      yield* ledger.insertRun(runOf(issue, "read-only-run", { startedAtMillis: 1500 }));

      yield* startOver({ item: issue });

      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), [itemBranch]);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect.each([
    { artifacts: [], pullRequest: null },
    {
      artifacts: [pullRequestArtifact("PullRequestOpened")],
      pullRequest: { number: 5, url: "https://github.com/colonylabs/cogwork/pull/5" },
    },
  ])(
    "previews the item's Runs, its branch, its commits that are not pushed, and pull request $pullRequest.number",
    ({ artifacts, pullRequest }) =>
      Effect.gen(function* () {
        yield* seed(issue);
        yield* seed(otherIssue);
        yield* (yield* RunLedger).insertRun(runOf(issue, "second-run"));
        yield* Effect.forEach(artifacts, (yield* WorkflowArtifactStore).record, { concurrency: 1 });

        assert.deepStrictEqual(yield* previewStartOver({ item: issue }), {
          runs: 2,
          branch: itemBranch,
          unpushedCommits: 2,
          pullRequest,
        });
      }).pipe(Effect.provide(testLayer)),
  );

  it.effect.each([
    {
      case: "closes the pull request that Cogwork opened for the item, with a comment, and deletes its remote branch",
      artifacts: [pullRequestArtifact("PullRequestOpened")],
      calls: [
        "resolve",
        "close #5: Cogwork started this work item over, so it closed this pull request.",
        "delete 1-start-over",
      ],
    },
    {
      case: "keeps a pull request that Cogwork opened for another item and reads no source control",
      artifacts: [pullRequestArtifact("PullRequestOpened", { item: otherIssue })],
      calls: [],
    },
    {
      case: "keeps a pull request that a person opened",
      artifacts: [
        pullRequestArtifact("PullRequestUpdated"),
        pullRequestArtifact("PullRequestOpened", { number: 9 }),
      ],
      calls: ["resolve"],
    },
  ])("$case", ({ artifacts, calls }) =>
    Effect.gen(function* () {
      yield* seed(issue);
      yield* Effect.forEach(artifacts, (yield* WorkflowArtifactStore).record, { concurrency: 1 });

      yield* startOver({ item: issue });

      assert.deepStrictEqual(yield* Ref.get(yield* SourceControlCalls), calls);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("deletes no record when source control cannot close the pull request", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      yield* (yield* WorkflowArtifactStore).record(pullRequestArtifact("PullRequestOpened"));

      const error = yield* refusalOf(issue);

      assert.strictEqual(error?._tag === "StartOverRefused" && error.reason, "source-control-failed");
      assert.deepStrictEqual(yield* rowCounts(issue), seededCounts);
      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), []);
    }).pipe(
      Effect.provide(
        layerWith(itemGit, new IssueTrackerError({ reason: "unavailable", message: "GitHub is down" })),
      ),
    ),
  );

  it.effect("deletes the item's records when the tracker cannot delete its park notices", () =>
    Effect.gen(function* () {
      yield* seed(issue);

      yield* startOver({ item: issue });

      assert.deepStrictEqual(yield* rowCounts(issue), emptyCounts);
      assert.strictEqual(yield* runCountOf(issue), 0);
    }).pipe(
      Effect.provide(
        layerWith(itemGit, null, new IssueTrackerError({ reason: "unavailable", message: "GitHub is down" })),
      ),
    ),
  );

  it.effect("refuses and deletes nothing when a Run of another item uses the branch", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      yield* (yield* RunLedger).insertRun(runOf(otherIssue, "other-active", { branch: itemBranch }));

      const error = yield* refusalOf(issue);

      assert.strictEqual(error?._tag === "StartOverRefused" && error.reason, "run-active");
      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), []);
      assert.deepStrictEqual(yield* rowCounts(issue), seededCounts);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("deletes no record when Git cannot remove the worktree", () =>
    Effect.gen(function* () {
      yield* seed(issue);

      const error = yield* refusalOf(issue);

      assert.strictEqual(error?._tag === "StartOverRefused" && error.reason, "git-failed");
      assert.deepStrictEqual(yield* rowCounts(issue), seededCounts);
      assert.strictEqual(yield* runCountOf(issue), 1);
    }).pipe(
      Effect.provide(
        layerWith({
          ...itemGit,
          removeFailure: new GitError({
            command: "git worktree remove",
            message: "locked",
            retryable: false,
          }),
        }),
      ),
    ),
  );
});
