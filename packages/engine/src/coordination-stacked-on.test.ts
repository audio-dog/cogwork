import {
  Cause,
  LineageId,
  keyOf,
  ParkReason,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { Coordination, CoordinationGate } from "./coordination";
import { makeControlStoreCoordination } from "./coordination-control-store";
import { checkStackedOnPullRequests } from "./coordination-stacked-on";
import {
  CoordinationWrites,
  layer as coordinationWritesLayer,
  withWriteSignals,
} from "./coordination-writes";
import { IssueTracker, IssueTrackerError, makeEmpty } from "./issue-tracker";
import { withParkNotices } from "./park-notice";
import type { RegisteredWorkspace } from "./projects/projector";
import { readOnlyRegistry, WorkspaceRegistry } from "./projects/registry-service";
import { emptyService, type PullRequestState, SourceControlProvider } from "./source-control";
import { StackSelection } from "./stack-selection";
import { runCriticalCaller } from "./testing/request-caller";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";

class Probe extends Context.Service<
  Probe,
  {
    readonly notices: Queue.Queue<string>;
    readonly closeCalls: Ref.Ref<number>;
    readonly reads: Ref.Ref<number>;
    readonly openIssues: Ref.Ref<Effect.Effect<ReadonlyArray<WorkItemId>, IssueTrackerError>>;
    readonly below: Ref.Ref<Effect.Effect<PullRequestState, IssueTrackerError>>;
  }
>()("@cogwork/engine/coordination-stacked-on.test/Probe") {}

const workspace = WorkspaceId.make("cogwork");
const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1463") });
const operation = { workflow: "implement", operation: "operation" };
const lineage = { root: LineageId.make("issue:1463"), parent: null, hop: 0 };
const pullRequest = 1450;
const stackSelection = StackSelection.cases.StackedOn.make({ pullRequest, headBranch: "1450", stack: null });
const branches = { headBranch: "1450", baseBranch: "main" };
const stackedOnClosed = CoordinationGate.Parked({
  reason: ParkReason.cases.StackedOnClosed.make({ pullRequest }),
});

const registry = Layer.effect(
  WorkspaceRegistry,
  Schema.decodeEffect(WorkspaceConfig)({
    id: workspace,
    displayName: "Test workspace",
    checkoutPath: "/cogwork",
    issueTracker: { type: "github" },
  }).pipe(
    Effect.map((config) =>
      readOnlyRegistry({ workspaces: [{ source: "test", contributions: [], config }], failures: [] }),
    ),
  ),
);

const tracker = Layer.effect(
  IssueTracker,
  Effect.gen(function* () {
    const empty = yield* makeEmpty;
    const { notices, openIssues } = yield* Probe;
    return {
      ...empty,
      observe: () =>
        Ref.get(openIssues).pipe(
          Effect.flatten,
          Effect.map((ids) =>
            ids.map((id) => ({
              id,
              title: id,
              url: `https://github.com/colonylabs/cogwork/issues/${id.slice(1)}`,
              assignees: [],
              openBlockers: 0,
              priority: "medium" as const,
            })),
          ),
        ),
      commentIssue: (_binding, _item, body) => Queue.offer(notices, body).pipe(Effect.asVoid),
    };
  }),
);

const sourceControl = Layer.effect(
  SourceControlProvider,
  Effect.map(Probe, ({ closeCalls, reads, below }) => ({
    ...emptyService,
    pullRequestStates: (_workspace: RegisteredWorkspace, pullRequests: ReadonlyArray<number>) =>
      Ref.update(reads, (count) => count + 1).pipe(
        Effect.andThen(Ref.get(below)),
        Effect.flatten,
        Effect.map((state) => new Map(pullRequests.map((number) => [number, state]))),
      ),
    closePullRequest: () => Ref.update(closeCalls, (calls) => calls + 1),
  })),
);

const probe = (state: Effect.Effect<PullRequestState, IssueTrackerError>) =>
  Layer.effect(
    Probe,
    Effect.all(
      {
        notices: Queue.unbounded<string>(),
        closeCalls: Ref.make(0),
        reads: Ref.make(0),
        openIssues: Ref.make<Effect.Effect<ReadonlyArray<WorkItemId>, IssueTrackerError>>(
          Effect.succeed([WorkItemId.make("#1463"), WorkItemId.make("#1464")]),
        ),
        below: Ref.make(state),
      },
      { concurrency: 1 },
    ),
  );

const environment = (state: Effect.Effect<PullRequestState, IssueTrackerError>) =>
  Layer.effect(Coordination, withWriteSignals(withParkNotices(makeControlStoreCoordination))).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        tracker,
        sourceControl,
        registry,
        temporaryControlStoreLayer,
        coordinationWritesLayer,
        runCriticalCaller,
      ),
    ),
    Layer.provideMerge(probe(state)),
    Layer.provideMerge(NodeServices.layer),
  );

const closed = Effect.succeed<PullRequestState>({ ...branches, state: "closed" });
const open = Effect.succeed<PullRequestState>({ ...branches, state: "open" });
const merged = Effect.succeed<PullRequestState>({
  ...branches,
  state: "merged",
  mergeCommit: "abc",
  mergedAtMillis: 1,
});

type ClaimLineage = typeof lineage;

const claimStackedOn = (item: WorkItemRef, claimLineage: ClaimLineage, below: StackSelection) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(1);
    const coordination = yield* Coordination;
    yield* coordination.observe(item, claimLineage.root, Cause.cases.Unknown.make({}));
    return yield* coordination.claim(item, { operation, lineage: claimLineage, stackSelection: below });
  });

const releasedStackedOn = (item: WorkItemRef, claimLineage: ClaimLineage, below: StackSelection) =>
  Effect.gen(function* () {
    const claim = yield* claimStackedOn(item, claimLineage, below);
    yield* (yield* Coordination).release(item, claim);
  });

const claimStackedItem = () => claimStackedOn(issue, lineage, stackSelection);
const releasedStackedItem = () => releasedStackedOn(issue, lineage, stackSelection);

const sibling = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1464") });
const siblingLineage = { root: LineageId.make("issue:1464"), parent: null, hop: 0 };

it.effect(
  "parks the item when the pull request below closes unmerged, keeps the Claim, and closes no pull request",
  () =>
    Effect.gen(function* () {
      const coordination = yield* Coordination;
      const claim = yield* claimStackedItem();
      yield* TestClock.setTime(2);

      yield* checkStackedOnPullRequests();

      assert.deepStrictEqual((yield* coordination.read(issue)).claim, claim);
      assert.strictEqual(yield* Ref.get((yield* Probe).closeCalls), 0);
      yield* coordination.release(issue, claim);
      assert.deepStrictEqual((yield* coordination.read(issue)).gate(operation), stackedOnClosed);
    }).pipe(Effect.provide(environment(closed))),
);

it.effect("keeps the park after a hand back and a later Claim while the pull request is closed", () =>
  Effect.gen(function* () {
    const coordination = yield* Coordination;
    yield* releasedStackedItem();
    yield* TestClock.setTime(2);
    yield* checkStackedOnPullRequests();

    yield* TestClock.setTime(3);
    yield* coordination.handBack(issue, { by: "person" });
    yield* TestClock.setTime(4);
    yield* coordination.release(issue, yield* coordination.claim(issue, { operation, lineage }));

    assert.deepStrictEqual((yield* coordination.read(issue)).gate(operation), stackedOnClosed);
  }).pipe(Effect.provide(environment(closed))),
);

it.effect("posts one Park notice with the closed pull request and the two ways to continue", () =>
  Effect.gen(function* () {
    const { notices } = yield* Probe;
    yield* releasedStackedItem();

    yield* checkStackedOnPullRequests();
    const notice = yield* Queue.take(notices);
    yield* checkStackedOnPullRequests();
    yield* Effect.yieldNow;

    assert.include(notice, "Pull request #1450, which this item is stacked on, closed without a merge");
    assert.include(
      notice,
      "Open pull request #1450 again, or select **Start over** on this item in Cogwork.",
    );
    assert.strictEqual(yield* Queue.size(notices), 0);
  }).pipe(Effect.provide(environment(closed))),
);

const noParkCases = [
  { name: "a merged pull request", state: merged },
  { name: "an open pull request", state: open },
  {
    name: "a failed read",
    state: Effect.fail(new IssueTrackerError({ reason: "unavailable", retryable: true, message: "offline" })),
  },
];

it.effect.each(noParkCases)("does not park the item for $name", ({ state }) =>
  Effect.gen(function* () {
    yield* releasedStackedItem();

    yield* checkStackedOnPullRequests();
    yield* Effect.yieldNow;

    assert.strictEqual((yield* (yield* Coordination).read(issue)).gate(operation)._tag, "Open");
    assert.strictEqual(yield* Queue.size((yield* Probe).notices), 0);
  }).pipe(Effect.provide(environment(state))),
);

const setBelow = (state: Effect.Effect<PullRequestState, IssueTrackerError>) =>
  Effect.flatMap(Probe, ({ below }) => Ref.set(below, state));

it.effect(
  "clears the park when the pull request below is open again, with no hand back record and the same counters",
  () =>
    Effect.gen(function* () {
      const coordination = yield* Coordination;
      const claim = yield* claimStackedItem();
      yield* coordination.recordAttempt(issue, { operation, outcome: "failed", lineage });
      yield* coordination.release(issue, claim);
      yield* checkStackedOnPullRequests();
      const parked = yield* coordination.read(issue);
      const written = yield* (yield* CoordinationWrites).subscribe;

      yield* setBelow(open);
      yield* checkStackedOnPullRequests();

      const cleared = yield* coordination.read(issue);
      assert.deepStrictEqual(yield* PubSub.takeUpTo(written, 2), [keyOf(issue)]);
      assert.strictEqual(cleared.stackedOnPark, null);
      assert.strictEqual(cleared.handback, null);
      assert.deepStrictEqual(cleared.counters(operation), parked.counters(operation));
      assert.strictEqual(cleared.gate(operation)._tag, "AwaitingRetry");
    }).pipe(Effect.provide(environment(closed))),
);

const checkWritingNothing = () =>
  Effect.gen(function* () {
    const coordination = yield* Coordination;
    const rewrite = () => Effect.die("wrote a closed fact that was already stored");
    yield* checkStackedOnPullRequests().pipe(
      Effect.provideService(Coordination, {
        ...coordination,
        recordStackedOnClosed: rewrite,
        clearStackedOnClosed: rewrite,
      }),
    );
  });

it.effect("writes no closed fact when the stored fact already matches the pull request below", () =>
  Effect.gen(function* () {
    yield* releasedStackedItem();
    yield* checkWritingNothing();

    yield* setBelow(closed);
    yield* checkStackedOnPullRequests();
    yield* checkWritingNothing();
  }).pipe(Effect.provide(environment(open))),
);

it.effect("parks the item again, with a new Park notice, when the reopened pull request closes again", () =>
  Effect.gen(function* () {
    const { notices } = yield* Probe;
    yield* releasedStackedItem();
    yield* checkStackedOnPullRequests();
    yield* Queue.take(notices);

    yield* setBelow(open);
    yield* checkStackedOnPullRequests();
    yield* setBelow(closed);
    yield* TestClock.setTime(5);
    yield* checkStackedOnPullRequests();
    yield* Effect.yieldNow;

    assert.lengthOf(yield* Queue.clear(notices), 1);
    assert.deepStrictEqual((yield* (yield* Coordination).read(issue)).gate(operation), stackedOnClosed);
  }).pipe(Effect.provide(environment(closed))),
);

it.effect("keeps the park state across a daemon restart", () =>
  Effect.gen(function* () {
    yield* releasedStackedItem();
    yield* checkStackedOnPullRequests();
    const restarted = yield* makeControlStoreCoordination;
    assert.deepStrictEqual((yield* restarted.read(issue)).gate(operation), stackedOnClosed);

    yield* setBelow(open);
    yield* checkStackedOnPullRequests();
    assert.strictEqual(
      (yield* (yield* makeControlStoreCoordination).read(issue)).gate(operation)._tag,
      "Open",
    );
  }).pipe(Effect.provide(environment(closed))),
);

it.effect("clears the park when the pull request below merges, and reads it no more", () =>
  Effect.gen(function* () {
    yield* releasedStackedItem();
    yield* checkStackedOnPullRequests();

    yield* setBelow(merged);
    yield* checkStackedOnPullRequests();
    yield* checkStackedOnPullRequests();

    assert.strictEqual(yield* Ref.get((yield* Probe).reads), 2);
    assert.strictEqual((yield* (yield* Coordination).read(issue)).gate(operation)._tag, "Open");
  }).pipe(Effect.provide(environment(closed))),
);

it.effect("reads every pull request below in a Workspace with one call", () =>
  Effect.gen(function* () {
    yield* releasedStackedItem();
    yield* releasedStackedOn(
      sibling,
      siblingLineage,
      StackSelection.cases.StackedOn.make({ pullRequest: 1451, headBranch: "1451", stack: null }),
    );

    yield* checkStackedOnPullRequests();

    const coordination = yield* Coordination;
    assert.strictEqual(yield* Ref.get((yield* Probe).reads), 1);
    assert.deepStrictEqual((yield* coordination.read(issue)).gate(operation), stackedOnClosed);
    assert.deepStrictEqual(
      (yield* coordination.read(sibling)).gate(operation),
      CoordinationGate.Parked({ reason: ParkReason.cases.StackedOnClosed.make({ pullRequest: 1451 }) }),
    );
  }).pipe(Effect.provide(environment(closed))),
);

const setOpenIssues = (ids: Effect.Effect<ReadonlyArray<WorkItemId>, IssueTrackerError>) =>
  Effect.flatMap(Probe, ({ openIssues }) => Ref.set(openIssues, ids));

it.effect(
  "reads no pull request below for an item that is no longer open, until the item is open again",
  () =>
    Effect.gen(function* () {
      const { reads } = yield* Probe;
      yield* releasedStackedItem();
      yield* checkStackedOnPullRequests();

      yield* setOpenIssues(Effect.succeed([]));
      yield* checkStackedOnPullRequests();
      const whileFinished = yield* Ref.get(reads);
      yield* setOpenIssues(Effect.succeed([issue.id]));
      yield* setBelow(open);
      yield* checkStackedOnPullRequests();

      assert.deepStrictEqual([whileFinished, yield* Ref.get(reads)], [1, 2]);
      assert.strictEqual((yield* (yield* Coordination).read(issue)).gate(operation)._tag, "Open");
    }).pipe(Effect.provide(environment(closed))),
);

it.effect("parks the item when the open items of the tracker cannot be read", () =>
  Effect.gen(function* () {
    yield* releasedStackedItem();
    yield* setOpenIssues(
      Effect.fail(new IssueTrackerError({ reason: "unavailable", retryable: true, message: "offline" })),
    );

    yield* checkStackedOnPullRequests();

    assert.deepStrictEqual((yield* (yield* Coordination).read(issue)).gate(operation), stackedOnClosed);
  }).pipe(Effect.provide(environment(closed))),
);
