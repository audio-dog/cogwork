import {
  IssueTrackerType,
  SourceControlType,
  type WorkflowCatalogKey,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Queue from "effect/Queue";
import * as Redacted from "effect/Redacted";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { CredentialStore } from "./credential-store";
import { GitHubClient } from "./github/client";
import { configLayer, fetchLayer } from "./github/client-fixtures";
import { openPullRequestsOf } from "./github/provider-stacks";
import { githubPullRequestTriggerSourceOf } from "./github/pull-request-trigger-source";
import { type FakeGitHub, type FakeGitHubItem, fakeGitHub } from "./github/request-count-fixtures";
import {
  githubTrackerInstance,
  noStackedOn,
  registryState,
  subscription,
  workspaceId,
} from "./github/trigger-source-fixtures";
import { LinearClient, layer as linearClientLayer } from "./linear/client";
import { issueReadsOf as linearIssueReadsOf } from "./linear/host";
import { type FakeLinear, type FakeLinearIssue, fakeLinear } from "./linear/request-count-fixtures";
import type { RegisteredWorkspace } from "./projector";
import { blockersHaveOpenPullRequestsFilter } from "./provider-trigger-source";
import * as RequestBudget from "./request-budget";
import { RequestCaller } from "./request-budget";
import { countingFetch } from "./testing/provider-request-counting";
import { trackerTriggerSourceOf } from "./tracker-trigger-source";
import type { TriggerSource, TriggerSubscription } from "./trigger-source";

const fixtureStartMillis = Date.UTC(2026, 10, 1);
const pollStartMillis = Date.UTC(2026, 11, 1);
const changeMillis = pollStartMillis + 120_000;
const coldReadTimeoutMillis = 30_000;
const changedItems = [20, 240, 480];
const label = "ready-for-agent";

const isLabelled = (number: number) => number % 20 === 0;
const blockersOf = (number: number) => (number % 40 === 0 ? [number - 1] : []);
const createdAtOf = (number: number) => fixtureStartMillis + number * 1_000;
const itemNumbers = (open: number) => Array.from({ length: open }, (_, index) => index + 1);

const githubItem = (number: number): FakeGitHubItem => ({
  number,
  createdAtMillis: createdAtOf(number),
  updatedAtMillis: createdAtOf(number),
  headSha: `head-${number}`,
  labels: isLabelled(number) ? [label] : [],
  blockers: blockersOf(number),
  closes: [number],
  comments: 1,
});

const githubItems = (open: number) =>
  new Map(itemNumbers(open).map((number) => [number, githubItem(number)] as const));

const pushedWithComment = (item: FakeGitHubItem): FakeGitHubItem => ({
  ...item,
  updatedAtMillis: changeMillis,
  headSha: `${item.headSha}-pushed`,
  comments: item.comments + 1,
});

const linearIdentifier = (number: number) => `AUD-${number}`;

const linearIssue = (number: number): FakeLinearIssue => ({
  identifier: linearIdentifier(number),
  createdAtMillis: createdAtOf(number),
  updatedAtMillis: createdAtOf(number),
  labels: isLabelled(number) ? [label] : [],
  blockerIds: blockersOf(number).map(linearIdentifier),
  comments: 1,
  commentedAtMillis: createdAtOf(number),
});

const linearIssues = (open: number): FakeLinear =>
  new Map(itemNumbers(open).map((number) => [linearIdentifier(number), linearIssue(number)] as const));

const commented = (issue: FakeLinearIssue): FakeLinearIssue => ({
  ...issue,
  comments: issue.comments + 1,
  commentedAtMillis: changeMillis,
});

const changeEach = <K, A>(items: Map<K, A>, keys: ReadonlyArray<K>, change: (item: A) => A) =>
  keys.forEach((key) => {
    const item = items.get(key);
    if (item !== undefined) items.set(key, change(item));
  });

interface Scenario {
  readonly nextPoll: Effect.Effect<string | null>;
  readonly counted: Effect.Effect<number>;
  readonly change: Effect.Effect<void>;
}

const observedPolls = Effect.fn("ProviderRequestCounts.observedPolls")(function* (
  source: TriggerSource,
  subscriptions: ReadonlyArray<TriggerSubscription>,
) {
  const healthReports = yield* Queue.unbounded<string | null>();
  yield* source
    .observe(subscriptions, undefined, (message) => Queue.offer(healthReports, message))
    .pipe(Stream.runDrain, Effect.forkScoped);
  return { nextPoll: Queue.take(healthReports) };
});

const costOfNextPoll = Effect.fn("ProviderRequestCounts.costOfNextPoll")(function* (scenario: Scenario) {
  const before = yield* scenario.counted;
  yield* TestClock.adjust("60 seconds");
  const failure = yield* scenario.nextPoll;
  return { cost: (yield* scenario.counted) - before, failure };
});

const pollCosts = Effect.fn("ProviderRequestCounts.pollCosts")(function* (scenario: Scenario) {
  yield* scenario.nextPoll;
  const quiet = yield* costOfNextPoll(scenario);
  yield* scenario.change;
  const changed = yield* costOfNextPoll(scenario);
  return { quiet, changed };
});

const githubFake = Effect.fn("ProviderRequestCounts.githubFake")(function* (open: number) {
  const github: FakeGitHub = { pulls: githubItems(open), issues: githubItems(open) };
  const transport = countingFetch(fakeGitHub(github));
  const changeItems = () => {
    changeEach(github.pulls, changedItems, pushedWithComment);
    changeEach(github.issues, changedItems, pushedWithComment);
  };
  const client = yield* Effect.provide(GitHubClient, fetchLayer(transport.fetch));
  return { client, counted: transport.counted, change: Effect.sync(changeItems) };
});

const githubScenario = Effect.fn("ProviderRequestCounts.githubScenario")(function* (
  open: number,
  sourceOf: (client: GitHubClient["Service"]) => TriggerSource,
  subscriptions: ReadonlyArray<TriggerSubscription>,
) {
  const github = yield* githubFake(open);
  const { nextPoll } = yield* observedPolls(sourceOf(github.client), subscriptions);
  return { nextPoll, counted: github.counted, change: github.change } satisfies Scenario;
});

const linearWorkspace: RegisteredWorkspace = {
  source: "test",
  repository: "acme/example",
  contributions: [],
  config: WorkspaceConfig.make({
    id: WorkspaceId.make("linear-workspace"),
    displayName: "Linear workspace",
    checkoutPath: "/repos/linear",
    issueTracker: { type: IssueTrackerType.make("linear"), connectionId: "unbound", teams: ["AUD"] },
    sourceControl: { type: SourceControlType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};

const linearCredentials = Layer.merge(
  Layer.mock(CredentialStore, {
    bearerToken: () => Effect.succeed({ source: "env", token: Redacted.make("token"), identity: null }),
  }),
  RequestBudget.layer,
);

const linearFake = Effect.fn("ProviderRequestCounts.linearFake")(function* (open: number) {
  const linear = linearIssues(open);
  const transport = countingFetch(fakeLinear(linear));
  vi.stubGlobal("fetch", transport.fetch);
  const changeItems = () => changeEach(linear, changedItems.map(linearIdentifier), commented);
  const client = yield* Effect.provide(LinearClient, Layer.provide(linearClientLayer, linearCredentials));
  return { client, counted: transport.counted, change: Effect.sync(changeItems) };
});

const totalOf = (counts: ReadonlyArray<number>) => counts.reduce((total, count) => total + count, 0);

const readyForAgent = [{ id: "label", value: label }];

const trackerWorkspaces = { github: workspaceId, linear: linearWorkspace.config.id };

const trackerSubscriptions = (system: "github" | "linear", filters: ReadonlyArray<WorkflowCatalogKey>) =>
  [
    subscription(`${system}.issue-has-label`, "ready", readyForAgent),
    subscription(`${system}.new-comment-from-person`, "comment", readyForAgent),
  ].map((subscribed) => ({ ...subscribed, workspaces: [trackerWorkspaces[system]], filters }));

const stackFilter = (system: "github" | "linear") => [blockersHaveOpenPullRequestsFilter(system).entry.key];

const githubPullRequests = (open: number) =>
  githubScenario(
    open,
    (client) => githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }), noStackedOn),
    [
      subscription("github.pull-request-checks-failed", "checks"),
      subscription("github.pull-request-conflicts-with-base", "conflicts"),
      subscription("github.new-review-comment-from-person", "review"),
    ],
  );

const githubTracker = (filters: ReadonlyArray<WorkflowCatalogKey>) => (open: number) =>
  githubScenario(
    open,
    (client) =>
      githubTrackerInstance(client, Effect.succeed({ ...registryState }), null, openPullRequestsOf(client)),
    trackerSubscriptions("github", filters),
  );

const linearTracker = (filters: ReadonlyArray<WorkflowCatalogKey>) =>
  Effect.fn("ProviderRequestCounts.linearTracker")(function* (open: number) {
    const linear = yield* linearFake(open);
    const github = yield* githubFake(open);
    const source = trackerTriggerSourceOf(
      "linear",
      linearIssueReadsOf(linear.client),
      openPullRequestsOf(github.client),
      Effect.succeed({ workspaces: [linearWorkspace], failures: [] }),
      null,
    );
    const { nextPoll } = yield* observedPolls(source, trackerSubscriptions("linear", filters));
    return {
      nextPoll,
      counted: Effect.all([linear.counted, github.counted], { concurrency: 1 }).pipe(Effect.map(totalOf)),
      change: Effect.andThen(linear.change, github.change),
    } satisfies Scenario;
  });

const linearLabelledReads = Effect.fn("ProviderRequestCounts.linearLabelledReads")(function* (open: number) {
  const linear = yield* linearFake(open);
  return {
    nextPoll: linearIssueReadsOf(linear.client)
      .openItemsWithLabel(linearWorkspace, label)
      .pipe(Effect.provideService(RequestCaller, "trigger-poll"), Effect.orDie, Effect.as(null)),
    counted: linear.counted,
    change: linear.change,
  } satisfies Scenario;
});

type ScenarioOf = (open: number) => Effect.Effect<Scenario, never, Scope.Scope>;

// Each new reader of a provider adds its row, so a request for each open item fails this table.
const budgets: ReadonlyArray<{
  readonly source: string;
  readonly scenario: ScenarioOf;
  readonly quiet: number;
  readonly perChange: number;
}> = [
  { source: "the GitHub pull request Trigger source", scenario: githubPullRequests, quiet: 1, perChange: 5 },
  { source: "the GitHub issue Trigger source", scenario: githubTracker([]), quiet: 1, perChange: 3 },
  {
    source: "the GitHub issue Trigger source with the blockers filter",
    scenario: githubTracker(stackFilter("github")),
    quiet: 2,
    perChange: 4,
  },
  { source: "the Linear issue Trigger source", scenario: linearTracker([]), quiet: 2, perChange: 2 },
  {
    source: "the Linear issue Trigger source with the blockers filter",
    scenario: linearTracker(stackFilter("linear")),
    quiet: 3,
    perChange: 4,
  },
  { source: "the Linear labelled reads", scenario: linearLabelledReads, quiet: 1, perChange: 0 },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("provider request counts", () => {
  it.effect.each(budgets)(
    "$source costs $quiet requests on a quiet poll at 500 and at 1,000 open items",
    ({ scenario, quiet, perChange }) =>
      Effect.gen(function* () {
        yield* TestClock.setTime(pollStartMillis);
        const [atFiveHundred, atOneThousand] = yield* Effect.forEach(
          [500, 1_000],
          (open) => scenario(open).pipe(Effect.flatMap(pollCosts), Effect.scoped),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(atOneThousand, atFiveHundred);
        assert.deepStrictEqual(atFiveHundred?.quiet, { cost: quiet, failure: null });
        assert.isNull(atFiveHundred?.changed.failure);
        assert.isAtMost(
          atFiveHundred?.changed.cost ?? Number.POSITIVE_INFINITY,
          quiet + perChange * changedItems.length,
        );
      }).pipe(Effect.provide(configLayer)),
    coldReadTimeoutMillis,
  );
});
