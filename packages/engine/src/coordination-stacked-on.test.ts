import {
  BranchName,
  Cause,
  LineageId,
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
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { Coordination, CoordinationGate } from "./coordination";
import { makeControlStoreCoordination } from "./coordination-control-store";
import { parkItemsStackedOnClosed } from "./coordination-stacked-on";
import { IssueTracker, IssueTrackerError, makeEmpty } from "./issue-tracker";
import { withParkNotices } from "./park-notice";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { emptyService, type PullRequestState, SourceControlProvider } from "./source-control";
import { runCriticalCaller } from "./testing/request-caller";
import { temporaryControlStoreLayer } from "./testing/temporary-control-store";

class Probe extends Context.Service<
  Probe,
  {
    readonly notices: Queue.Queue<string>;
    readonly closeCalls: Ref.Ref<number>;
  }
>()("@cogwork/engine/coordination-stacked-on.test/Probe") {}

const workspace = WorkspaceId.make("cogwork");
const issue = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1463") });
const operation = { workflow: "implement", operation: "operation" };
const lineage = { root: LineageId.make("issue:1463"), parent: null, hop: 0 };
const pullRequest = 1450;
const stackedOn = { pullRequest, headBranch: BranchName.make("1450"), stack: null };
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
    const { notices } = yield* Probe;
    return {
      ...empty,
      commentIssue: (_binding, _item, body) => Queue.offer(notices, body).pipe(Effect.asVoid),
    };
  }),
);

const sourceControl = (state: Effect.Effect<PullRequestState, IssueTrackerError>) =>
  Layer.effect(
    SourceControlProvider,
    Effect.map(Probe, ({ closeCalls }) => ({
      ...emptyService,
      pullRequestState: () => state,
      closePullRequest: () => Ref.update(closeCalls, (calls) => calls + 1),
    })),
  );

const probe = Layer.effect(
  Probe,
  Effect.all({ notices: Queue.unbounded<string>(), closeCalls: Ref.make(0) }, { concurrency: 1 }),
);

const environment = (state: Effect.Effect<PullRequestState, IssueTrackerError>) =>
  Layer.effect(Coordination, withParkNotices(makeControlStoreCoordination)).pipe(
    Layer.provideMerge(
      Layer.mergeAll(tracker, sourceControl(state), registry, temporaryControlStoreLayer, runCriticalCaller),
    ),
    Layer.provideMerge(probe),
    Layer.provideMerge(NodeServices.layer),
  );

const closed = Effect.succeed<PullRequestState>({ ...branches, state: "closed" });

const claimStackedItem = () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(1);
    const coordination = yield* Coordination;
    yield* coordination.observe(issue, "issue:1463", Cause.cases.Unknown.make({}));
    return yield* coordination.claim(issue, { operation, lineage, stackedOn });
  });

const releasedStackedItem = () =>
  Effect.gen(function* () {
    const claim = yield* claimStackedItem();
    yield* (yield* Coordination).release(issue, claim);
  });

it.effect(
  "parks the item when the pull request below closes unmerged, keeps the Claim, and closes no pull request",
  () =>
    Effect.gen(function* () {
      const coordination = yield* Coordination;
      const claim = yield* claimStackedItem();
      yield* TestClock.setTime(2);

      yield* parkItemsStackedOnClosed();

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
    yield* parkItemsStackedOnClosed();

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

    yield* parkItemsStackedOnClosed();
    const notice = yield* Queue.take(notices);
    yield* parkItemsStackedOnClosed();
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
  {
    name: "a merged pull request",
    state: Effect.succeed<PullRequestState>({
      ...branches,
      state: "merged",
      mergeCommit: "abc",
      mergedAtMillis: 1,
    }),
  },
  { name: "an open pull request", state: Effect.succeed<PullRequestState>({ ...branches, state: "open" }) },
  {
    name: "a failed read",
    state: Effect.fail(new IssueTrackerError({ reason: "unavailable", retryable: true, message: "offline" })),
  },
];

it.effect.each(noParkCases)("does not park the item for $name", ({ state }) =>
  Effect.gen(function* () {
    yield* releasedStackedItem();

    yield* parkItemsStackedOnClosed();
    yield* Effect.yieldNow;

    assert.strictEqual((yield* (yield* Coordination).read(issue)).gate(operation)._tag, "Open");
    assert.strictEqual(yield* Queue.size((yield* Probe).notices), 0);
  }).pipe(Effect.provide(environment(state))),
);
