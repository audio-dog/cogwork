import {
  BranchName,
  LineageId,
  RunId,
  WorkflowActionArtifact,
  WorkflowActionOrigin,
  WorkflowId,
  WorkItemId,
  WorkItemKey,
  WorkItemRef,
  WorkspaceConfig,
} from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { Coordination, fold } from "./coordination";
import { checkStackedOnPullRequests } from "./coordination-stacked-on";
import { recordedManagerLayer, WorktreeRecorder } from "./git/worktree-fixtures";
import { worktreePathFor, worktreeRoot } from "./git/worktree-naming";
import { fetchLayer } from "./github/client-fixtures";
import { layer as githubProviderLayer } from "./github/provider";
import { type FakeGitHub, type FakeGitHubItem, fakeGitHub } from "./github/request-count-fixtures";
import { subscription, workspace as githubWorkspace } from "./github/trigger-source-fixtures";
import { IssueTracker } from "./issue-tracker/issue-tracker";
import { routedLayer } from "./issue-tracker/issue-tracker-router";
import {
  type FakeLinearIssue,
  fakeLinear,
  fakeLinearClientLayer,
  fakeLinearWorkspace,
} from "./linear/request-count-fixtures";
import type { RegisteredWorkspace } from "./projector";
import { readyToMergeByWorkspace } from "./read-model";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { RequestCaller } from "./request-budget";
import { layerMemory as runLedgerLayer } from "./run-ledger-fixtures";
import { SourceControlProvider, type StackedOnRecord } from "./source-control";
import { countingFetch, type RoundTrip } from "./testing/provider-request-counting";
import { AssigneeGate, layer as assigneeGateLayer } from "./triggers/trigger-observation-assignees";
import { memoryLayer as workflowArtifactStoreLayer, WorkflowArtifactStore } from "./workflow-artifact-store";
import { maintainWorktrees } from "./worktree-maintenance";

const openItems = 500;
const startMillis = Date.UTC(2026, 11, 1);
const itemNumbers = Array.from({ length: openItems }, (_, index) => index + 1);
const fullPages = 5;
const emptyLastPage = 1;
const draftPull = 7;
const readyPull = 8;

const githubItem = (number: number, createdAtMillis = startMillis - number * 1_000): FakeGitHubItem => ({
  number,
  createdAtMillis,
  updatedAtMillis: startMillis - number * 1_000,
  headSha: `head-${number}`,
  labels: [],
  blockers: [],
  closes: [],
  comments: 0,
  draft: number === draftPull,
});

const linearIssue = (number: number): FakeLinearIssue => ({
  identifier: `AUD-${number}`,
  createdAtMillis: startMillis - number * 1_000,
  updatedAtMillis: startMillis - number * 1_000,
  labels: [],
  blockerIds: [],
  comments: 0,
  commentedAtMillis: startMillis,
});

const withWorktrees = (workspace: RegisteredWorkspace): RegisteredWorkspace => ({
  ...workspace,
  config: WorkspaceConfig.make({ ...workspace.config, worktrees: { reapAfterMillis: 1_000 } }),
});

const openedPullRequest = (workspace: RegisteredWorkspace) => (number: number) =>
  WorkflowActionArtifact.make({
    kind: "PullRequestOpened",
    workspace: workspace.config.id,
    issue: WorkItemId.make(`#${number}`),
    url: `https://github.com/acme/example/pull/${number}`,
    origin: WorkflowActionOrigin.make({
      item: WorkItemKey.make(`issue:workspace:%23${number}`),
      workflow: WorkflowId.make("workflow"),
      attempt: RunId.make(`run-${number}`),
      writeKey: `write-${number}`,
      lineage: { root: LineageId.make(`issue:workspace:%23${number}`), parent: null, hop: 0 },
    }),
  });

const stackedOnClosedItem = (workspace: RegisteredWorkspace): StackedOnRecord => ({
  item: WorkItemRef.cases.Issue.make({ workspace: workspace.config.id, id: WorkItemId.make("#9000") }),
  stackedOn: { pullRequest: 1, headBranch: BranchName.make("1-work"), stack: null },
  mergedAtMillis: null,
  closedAtMillis: null,
});

const stackedOnLayer = (workspace: RegisteredWorkspace) =>
  Layer.mock(Coordination, {
    fold,
    stackedOnIn: () => Effect.succeed([stackedOnClosedItem(workspace)]),
  });

const tripKinds: ReadonlyArray<readonly [string, (trip: RoundTrip) => boolean]> = [
  ["pull request list page", ({ url }) => url.includes("/pulls?")],
  ["closing references page", ({ body }) => body.includes("ClosingReferences")],
  ["GitHub issue list page", ({ url }) => url.includes("/issues?")],
  ["Linear item list page", ({ body }) => body.includes("query TeamsByKey(")],
  ["collaborator permission", ({ url }) => url.includes("/collaborators/")],
  ["connected account", ({ url }) => url.endsWith("/user")],
  ["check runs", ({ url }) => url.includes("/check-runs")],
  ["reviews", ({ url }) => url.includes("/reviews")],
  ["pull request detail", ({ url }) => /\/pulls\/\d+$/.test(url)],
];

const kindOf = (trip: RoundTrip) => tripKinds.find(([, matches]) => matches(trip))?.[0] ?? trip.url;

const tally = (trips: ReadonlyArray<RoundTrip>) =>
  Object.fromEntries([...Map.groupBy(trips, kindOf)].map(([kind, sent]) => [kind, sent.length]));

const forbidden = () => Response.json({ message: "Forbidden" }, { status: 403 });

const daemonOf = (workspace: RegisteredWorkspace, branches: ReadonlyArray<string>) => {
  const refused = new Set<string>();
  const github: FakeGitHub = {
    pulls: new Map(itemNumbers.map((number) => [number, githubItem(number)] as const)),
    issues: new Map(itemNumbers.map((number) => [number, githubItem(number)] as const)),
  };
  const linear = new Map(itemNumbers.map((number) => [`AUD-${number}`, linearIssue(number)] as const));
  const respond = fakeGitHub(github);
  const githubTransport = countingFetch((request, body) =>
    refused.has(new URL(request.url).pathname) ? forbidden() : respond(request, body),
  );
  const linearTransport = countingFetch(fakeLinear(linear));
  vi.stubGlobal("fetch", linearTransport.fetch);
  const root = worktreeRoot(workspace.config.checkoutPath);
  const worktrees = branches.map((branch) => ({ path: worktreePathFor(root, branch), branch }));
  const coordination = stackedOnLayer(workspace);
  const layer = assigneeGateLayer.pipe(
    Layer.provideMerge(Layer.mergeAll(routedLayer, githubProviderLayer)),
    Layer.provideMerge(
      Layer.mergeAll(
        fetchLayer(githubTransport.fetch),
        fakeLinearClientLayer,
        Layer.succeed(WorkspaceRegistry, readOnlyRegistry({ workspaces: [workspace], failures: [] })),
        recordedManagerLayer({ worktrees }),
        runLedgerLayer,
        workflowArtifactStoreLayer,
        coordination,
        FileSystem.layerNoop({}),
        Path.layer,
      ),
    ),
  );
  return { github, refused, layer, transports: [githubTransport, linearTransport] };
};

type Daemon = ReturnType<typeof daemonOf>;
type DaemonServices = Layer.Success<Daemon["layer"]>;

const withDaemon = <A, E>(
  workspace: RegisteredWorkspace,
  branches: ReadonlyArray<string>,
  test: (daemon: Daemon) => Effect.Effect<A, E, DaemonServices | Scope.Scope>,
) => {
  const daemon = daemonOf(workspace, branches);
  return TestClock.setTime(startMillis).pipe(
    Effect.andThen(test(daemon)),
    Effect.scoped,
    Effect.provide(daemon.layer),
  );
};

const roundTripsOf = ({ transports }: Daemon) =>
  Effect.forEach(transports, ({ roundTrips }) => roundTrips, { concurrency: 1 });

const sentDuring = Effect.fn("MaintenanceRequestCounts.sentDuring")(
  function* <E, R>(daemon: Daemon, reads: Effect.Effect<unknown, E, R>) {
    const before = yield* roundTripsOf(daemon);
    yield* reads;
    const after = yield* roundTripsOf(daemon);
    return tally(after.flatMap((trips, index) => trips.slice(before[index]?.length)));
  },
  Effect.provideService(RequestCaller, "maintenance"),
);

const heartbeat = Effect.fn("MaintenanceRequestCounts.heartbeat")(function* () {
  yield* readyToMergeByWorkspace(yield* (yield* WorkspaceRegistry).state);
  yield* maintainWorktrees();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

interface TrackerCase {
  readonly tracker: string;
  readonly workspace: RegisteredWorkspace;
  readonly branch: string;
  readonly itemPages: Readonly<Record<string, number>>;
}

const maintainedWorkspace = withWorktrees(githubWorkspace);

const gatedWorkspace: RegisteredWorkspace = {
  ...maintainedWorkspace,
  config: WorkspaceConfig.make({
    ...maintainedWorkspace.config,
    issueTracker: { ...githubWorkspace.config.issueTracker, assigneeAllowlist: ["owner"] },
  }),
};

const gatePullRequestClosing = (issue: number) =>
  Effect.flatMap(AssigneeGate, (gate) =>
    gate.passesAssigneeGate({
      key: WorkItemRef.cases.PullRequest.make({ workspace: gatedWorkspace.config.id, number: 1 }),
      workspace: gatedWorkspace.config.id,
      pullRequest: { author: "member", headRef: "feature", closingIssueNumbers: [issue] },
    }),
  );

const readSharedLists = Effect.fn("MaintenanceRequestCounts.readSharedLists")(
  function* () {
    yield* (yield* IssueTracker).observe(maintainedWorkspace, "shared");
    yield* (yield* SourceControlProvider).openPullRequestBranches(maintainedWorkspace, "shared");
  },
  Effect.provideService(RequestCaller, "maintenance"),
);

const removedWorktrees = () => Effect.flatMap(WorktreeRecorder, ({ removed }) => Ref.get(removed));

const trackers: ReadonlyArray<TrackerCase> = [
  {
    tracker: "GitHub",
    workspace: maintainedWorkspace,
    branch: "1-work",
    itemPages: { "GitHub issue list page": fullPages + emptyLastPage },
  },
  {
    tracker: "Linear",
    workspace: withWorktrees(fakeLinearWorkspace),
    branch: "aud-1-work",
    itemPages: { "Linear item list page": fullPages },
  },
];

describe("maintenance request counts", () => {
  it.effect.each(trackers)(
    "a quiet heartbeat of a $tracker Workspace reads each list page one time and no author's permission",
    ({ workspace, branch, itemPages }) =>
      withDaemon(workspace, [branch], (daemon) =>
        Effect.gen(function* () {
          const artifacts = yield* WorkflowArtifactStore;
          yield* Effect.forEach(
            [draftPull, readyPull].map(openedPullRequest(workspace)),
            (artifact) => artifacts.record(artifact),
            { concurrency: 1 },
          );
          const cold = yield* sentDuring(daemon, heartbeat());
          yield* TestClock.adjust("60 seconds");

          assert.notProperty(cold, "collaborator permission");
          assert.deepStrictEqual(yield* sentDuring(daemon, heartbeat()), {
            "pull request list page": fullPages + emptyLastPage,
            "closing references page": 1,
            "check runs": 1,
            reviews: 1,
            "pull request detail": 1,
            ...itemPages,
          });
          assert.deepStrictEqual(yield* removedWorktrees(), []);
        }),
      ),
  );

  it.effect("a heartbeat within 60 seconds of a pull request poll sends no pull request list read", () =>
    withDaemon(maintainedWorkspace, ["1-work"], (daemon) =>
      Effect.gen(function* () {
        const provider = yield* SourceControlProvider;
        const polled = yield* Queue.unbounded<string | null>();
        const [source] = provider.triggerSourcesOf?.() ?? [];
        if (source === undefined) return assert.fail("the provider has no Trigger source");
        yield* source
          .observe(
            [subscription("github.pull-request-checks-failed", "checks")],
            { sweep: () => Effect.die("unused"), canPassAssigneeGate: () => Effect.succeed(false) },
            (message) => Queue.offer(polled, message),
          )
          .pipe(Stream.runDrain, Effect.forkScoped);
        assert.isNull(yield* Queue.take(polled));
        yield* TestClock.adjust("59 seconds");

        assert.deepStrictEqual(yield* sentDuring(daemon, heartbeat()), {
          "GitHub issue list page": fullPages + emptyLastPage,
        });
      }),
    ),
  );

  it.effect(
    "the Assignee ownership gate, worktree maintenance, and the stacked-on check share one item list",
    () =>
      withDaemon(gatedWorkspace, ["1-work"], (daemon) =>
        Effect.gen(function* () {
          const sent = yield* sentDuring(
            daemon,
            Effect.all([gatePullRequestClosing(1), maintainWorktrees(), checkStackedOnPullRequests()], {
              concurrency: 1,
            }),
          );

          assert.strictEqual(sent["GitHub issue list page"], fullPages + emptyLastPage);
        }),
      ),
  );

  it.effect("the gate's lookup of one item does not extend the age of the item list", () =>
    withDaemon(gatedWorkspace, [], (daemon) =>
      Effect.gen(function* () {
        yield* sentDuring(daemon, gatePullRequestClosing(9_001));
        yield* TestClock.adjust("50 seconds");
        const lookup = yield* sentDuring(daemon, gatePullRequestClosing(9_002));
        yield* TestClock.adjust("10 seconds");
        const expired = yield* sentDuring(daemon, gatePullRequestClosing(9_002));

        assert.deepStrictEqual(lookup, { "https://api.github.com/repos/acme/example/issues/9002": 1 });
        assert.deepStrictEqual(expired, { "GitHub issue list page": fullPages + emptyLastPage });
      }),
    ),
  );

  it.effect.each([
    { opened: "item", open: ({ issues }: FakeGitHub) => issues.set(501, githubItem(501, startMillis)) },
    { opened: "pull request", open: ({ pulls }: FakeGitHub) => pulls.set(501, githubItem(501, startMillis)) },
  ])("keeps the worktree of the $opened that opened after the shared read", ({ open }) =>
    withDaemon(maintainedWorkspace, ["501-work", "9000-gone"], (daemon) =>
      Effect.gen(function* () {
        yield* readSharedLists();
        open(daemon.github);

        yield* sentDuring(daemon, maintainWorktrees());

        assert.deepStrictEqual(yield* removedWorktrees(), [
          { path: "/repos/example.worktrees/9000-gone", force: true },
        ]);
      }),
    ),
  );

  it.effect.each(["issues", "pulls"])("removes no worktree when the fresh read of the %s fails", (list) =>
    withDaemon(maintainedWorkspace, ["9000-gone"], (daemon) =>
      Effect.gen(function* () {
        yield* readSharedLists();
        const path = `/repos/acme/example/${list}`;
        daemon.refused.add(path);

        const refused = yield* sentDuring(daemon, maintainWorktrees());
        const keptWhileRefused = yield* removedWorktrees();
        daemon.refused.delete(path);
        yield* sentDuring(daemon, maintainWorktrees());

        assert.isNotEmpty(refused);
        assert.deepStrictEqual(keptWhileRefused, []);
        assert.lengthOf(yield* removedWorktrees(), 1);
      }),
    ),
  );
});
