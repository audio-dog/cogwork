import {
  Cause,
  DaemonEvent,
  keyOf,
  ParkReason,
  StartOverRefused,
  WorkflowActionPlan,
  WorkItemId,
  type WorkItemRef,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as SqlClient from "effect/sql/SqlClient";
import * as Struct from "effect/Struct";
import { TestClock } from "effect/testing";

import { makeControlStoreCoordination } from "./coordination-control-store";
import * as DaemonEventBus from "./daemon-event-bus";
import { GitError } from "./git/git";
import { WorktreeRecorder } from "./git/worktree-fixtures";
import { IssueTrackerError } from "./issue-tracker/issue-tracker";
import { RunLedger } from "./run-ledger";
import { StackSelection } from "./stack-selection";
import { previewStartOver, startOver } from "./start-over";
import {
  coordinationTables,
  earlierBranch,
  emptyCounts,
  issue,
  itemBranch,
  itemGit,
  layerWith,
  lineageOf,
  MemoryStartOvers,
  operation,
  otherIssue,
  ParkNoticeDeletes,
  pullRequest,
  pullRequestArtifact,
  rowCounts,
  runCountOf,
  runOf,
  seededCoordinationCounts,
  seededCounts,
  slackMessage,
  SourceControlCalls,
  startActiveRun,
  testLayer,
  workspace,
} from "./start-over-fixtures";
import { plan } from "./workflow-action-plan-fixtures";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { WorkflowArtifactStore } from "./workflow-artifact-store";

const seed = Effect.fn("test.seed")(function* (ref: WorkItemRef) {
  const sql = yield* SqlClient.SqlClient;
  const coordination = yield* makeControlStoreCoordination;
  const plans = yield* WorkflowActionPlanStore;
  const key = keyOf(ref);
  const lineage = lineageOf(ref);
  yield* coordination.observe(ref, "revision-1", Cause.cases.Unknown.make({}));
  const claim = yield* coordination.claim(ref, {
    operation,
    lineage,
    stackSelection: StackSelection.cases.StackedOn.make({
      pullRequest: 4,
      headBranch: "4-below",
      stack: null,
    }),
  });
  yield* coordination.recordAttempt(ref, { operation, outcome: "failed", lineage });
  yield* coordination.release(ref, claim);
  yield* coordination.park(ref, ParkReason.cases.Stuck.make({ summary: "blocked" }), operation);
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

const isStartOverRefused = Schema.is(StartOverRefused);

const refusalOf = (item: WorkItemRef) =>
  startOver({ item }).pipe(
    Effect.flip,
    Effect.orElseSucceed(() => null),
  );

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
          DaemonEvent.cases.ItemStartedOver.make({
            workspace,
            workItem: WorkItemId.make(keyOf(item)),
            emittedAtMillis: 0,
          }),
        ]);
        assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), deletedBranches);
        assert.deepStrictEqual(yield* Ref.get(yield* ParkNoticeDeletes), parkNoticeDeletes);
        const coordination = yield* makeControlStoreCoordination;
        assert.strictEqual(
          yield* coordination.observe(item, "revision-1", Cause.cases.Unknown.make({})),
          "moved",
        );
        assert.strictEqual((yield* coordination.read(item)).gate(operation)._tag, "Open");
      }).pipe(Effect.provide(testLayer)),
  );

  it.effect("refuses an item that is not a tracker issue or pull request and deletes nothing", () =>
    Effect.gen(function* () {
      yield* seed(slackMessage);

      const error = yield* refusalOf(slackMessage);

      assert.strictEqual(isStartOverRefused(error) && error.reason, "not-a-tracker-item");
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

      assert.strictEqual(isStartOverRefused(error) && error.reason, "run-active");
      assert.deepStrictEqual(yield* PubSub.takeUpTo(events, 10), []);
      assert.deepStrictEqual(yield* rowCounts(issue), { ...seededCounts, coordination_claim_events: 3 });
      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), []);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect(
    "starts the item over in Trigger observation and in the Workflow runner, and in neither when it refuses",
    () =>
      Effect.gen(function* () {
        yield* seed(issue);
        const coordination = yield* makeControlStoreCoordination;
        const claim = yield* coordination.claim(issue, { operation, lineage: lineageOf(issue) });
        const startOvers = yield* MemoryStartOvers;

        yield* refusalOf(issue);
        const afterRefusal = yield* Ref.get(startOvers);
        yield* coordination.release(issue, claim);
        yield* startOver({ item: issue });

        assert.deepStrictEqual(
          { afterRefusal, afterStartOver: yield* Ref.get(startOvers) },
          {
            afterRefusal: [],
            afterStartOver: [`Trigger observation ${keyOf(issue)}`, `Workflow runner ${keyOf(issue)}`],
          },
        );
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
        Effect.andThen(() => Effect.delay(coordination.release(issue, claim), "100 millis")),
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

  it.effect("removes the publication records of the item and keeps its other artifacts and other items", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      yield* seed(otherIssue);
      const publication = { base: "1400-below", stack: 7, cutFrom: "abc123" };
      const published = (item: WorkItemRef) =>
        pullRequestArtifact("PullRequestUpdated", { item, number: 8, publication });
      const store = yield* WorkflowArtifactStore;
      yield* Effect.forEach(
        [pullRequestArtifact("PullRequestUpdated"), published(issue), published(otherIssue)],
        store.record,
        { concurrency: 1 },
      );

      yield* startOver({ item: issue });

      assert.deepStrictEqual(
        (yield* store.all).map(({ origin, publication }) => ({ item: origin.item, publication })),
        [
          { item: keyOf(issue), publication: undefined },
          { item: keyOf(otherIssue), publication },
        ],
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("deletes no record when source control cannot close the pull request", () =>
    Effect.gen(function* () {
      yield* seed(issue);
      yield* (yield* WorkflowArtifactStore).record(pullRequestArtifact("PullRequestOpened"));

      const error = yield* refusalOf(issue);

      assert.strictEqual(isStartOverRefused(error) && error.reason, "source-control-failed");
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

      assert.strictEqual(isStartOverRefused(error) && error.reason, "run-active");
      assert.deepStrictEqual(yield* Ref.get((yield* WorktreeRecorder).deletedBranches), []);
      assert.deepStrictEqual(yield* rowCounts(issue), seededCounts);
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("deletes no record when Git cannot remove the worktree", () =>
    Effect.gen(function* () {
      yield* seed(issue);

      const error = yield* refusalOf(issue);

      assert.strictEqual(isStartOverRefused(error) && error.reason, "git-failed");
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
