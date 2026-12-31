import type { WorkflowCatalogKey } from "@cogwork/contracts";
import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Queue from "effect/Queue";
import type * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "./github/client";
import { configLayer, fetchLayer } from "./github/client-fixtures";
import { openPullRequestsOf } from "./github/provider-stacks";
import { githubPullRequestTriggerSourceOf } from "./github/pull-request-trigger-source";
import { type FakeGitHub, type FakeGitHubItem, fakeGitHub } from "./github/request-count-fixtures";
import {
  githubTrackerInstance,
  registryState,
  subscription,
  workspaceId,
} from "./github/trigger-source-fixtures";
import { LinearClient } from "./linear/client";
import { issueReadsOf as linearIssueReadsOf } from "./linear/host";
import {
  type FakeLinear,
  type FakeLinearIssue,
  fakeLinear,
  fakeLinearClientLayer,
  fakeLinearWorkspace,
} from "./linear/request-count-fixtures";
import { blockersHaveOpenPullRequestsFilter } from "./provider-trigger-source";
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
const loginAndPermissionReads = 2;

const isLabelled = (number: number) => number % 20 === 0;
const everyItem = () => true;
const pastTwoPollsOfRollingPages = (open: number) => open * 3;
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

const withBlocker = (item: FakeGitHubItem) => ({ ...item, blockers: [item.number + 10_000] });
const withLabel = (item: FakeGitHubItem) => ({ ...item, labels: [label] });
const blockedGithubItem = (number: number) => withBlocker(githubItem(number));
const labelledBlockedGithubItem = (number: number) => withLabel(blockedGithubItem(number));

const githubItems = (open: number, itemOf: (number: number) => FakeGitHubItem) =>
  new Map(itemNumbers(open).map((number) => [number, itemOf(number)] as const));

const pushedWithComment = (item: FakeGitHubItem): FakeGitHubItem => ({
  ...item,
  updatedAtMillis: changeMillis,
  headSha: `${item.headSha}-pushed`,
  comments: item.comments + 1,
});

const linearIdentifier = (number: number) => `AUD-${number}`;

const linearIssue =
  (labelled: (number: number) => boolean) =>
  (number: number): FakeLinearIssue => ({
    identifier: linearIdentifier(number),
    createdAtMillis: createdAtOf(number),
    updatedAtMillis: createdAtOf(number),
    labels: labelled(number) ? [label] : [],
    blockerIds: blockersOf(number).map(linearIdentifier),
    comments: 1,
    commentedAtMillis: createdAtOf(number),
  });

const linearIssues = (open: number, labelled: (number: number) => boolean): FakeLinear =>
  new Map(
    itemNumbers(open).map((number) => [linearIdentifier(number), linearIssue(labelled)(number)] as const),
  );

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

const githubFake = Effect.fn("ProviderRequestCounts.githubFake")(function* (
  open: number,
  itemOf: (number: number) => FakeGitHubItem = githubItem,
) {
  const github: FakeGitHub = { pulls: githubItems(open, itemOf), issues: githubItems(open, itemOf) };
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
  itemOf?: (number: number) => FakeGitHubItem,
) {
  const github = yield* githubFake(open, itemOf);
  const { nextPoll } = yield* observedPolls(sourceOf(github.client), subscriptions);
  return { nextPoll, counted: github.counted, change: github.change } satisfies Scenario;
});

const linearFake = Effect.fn("ProviderRequestCounts.linearFake")(function* (
  open: number,
  labelled: (number: number) => boolean,
) {
  const linear = linearIssues(open, labelled);
  const transport = countingFetch(fakeLinear(linear));
  vi.stubGlobal("fetch", transport.fetch);
  const changeItems = () => changeEach(linear, changedItems.map(linearIdentifier), commented);
  const client = yield* Effect.provide(LinearClient, fakeLinearClientLayer);
  return { client, counted: transport.counted, change: Effect.sync(changeItems) };
});

const readyForAgent = [{ id: "label", value: label }];

const trackerWorkspaces = { github: workspaceId, linear: fakeLinearWorkspace.config.id };

const trackerSubscriptions = (system: "github" | "linear", filters: ReadonlyArray<WorkflowCatalogKey>) =>
  [
    subscription(`${system}.issue-has-label`, "ready", readyForAgent),
    subscription(`${system}.new-comment-from-person`, "comment", readyForAgent),
  ].map((subscribed) => ({ ...subscribed, workspaces: [trackerWorkspaces[system]], filters }));

const stackFilter = (system: "github" | "linear") => [blockersHaveOpenPullRequestsFilter(system).entry.key];

const githubPullRequests = (open: number) =>
  githubScenario(
    open,
    (client) => githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState })),
    [
      subscription("github.pull-request-checks-failed", "checks"),
      subscription("github.pull-request-conflicts-with-base", "conflicts"),
      subscription("github.new-review-comment-from-person", "review"),
      subscription("github.pull-request-stack-behind-base", "stack"),
    ],
  );

const githubTracker = (filters: ReadonlyArray<WorkflowCatalogKey>) => (open: number) =>
  githubScenario(
    open,
    (client) =>
      githubTrackerInstance(client, Effect.succeed({ ...registryState }), null, openPullRequestsOf(client)),
    trackerSubscriptions("github", filters),
  );

const githubLabelTrigger = (itemOf: (number: number) => FakeGitHubItem) => (open: number) =>
  githubScenario(
    open,
    (client) => githubTrackerInstance(client, Effect.succeed({ ...registryState })),
    [subscription("github.issue-has-label", "ready", readyForAgent)],
    itemOf,
  );

const linearTracker = (filters: ReadonlyArray<WorkflowCatalogKey>) =>
  Effect.fn("ProviderRequestCounts.linearTracker")(function* (open: number) {
    const linear = yield* linearFake(open, isLabelled);
    const github = yield* githubFake(open);
    const source = trackerTriggerSourceOf(
      "linear",
      linearIssueReadsOf(linear.client),
      openPullRequestsOf(github.client),
      Effect.succeed({ workspaces: [fakeLinearWorkspace], failures: [] }),
      null,
    );
    const { nextPoll } = yield* observedPolls(source, trackerSubscriptions("linear", filters));
    return {
      nextPoll,
      counted: Effect.all([linear.counted, github.counted], { concurrency: 1 }).pipe(
        Effect.map(([linearCount, githubCount]) => linearCount + githubCount),
      ),
      change: Effect.andThen(linear.change, github.change),
    } satisfies Scenario;
  });

const linearLabelledReads = (labelled: (number: number) => boolean, openOf: (open: number) => number) =>
  Effect.fn("ProviderRequestCounts.linearLabelledReads")(function* (open: number) {
    const linear = yield* linearFake(openOf(open), labelled);
    return {
      nextPoll: linearIssueReadsOf(linear.client)
        .openItemsWithLabel(fakeLinearWorkspace, label)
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
  {
    source: "the GitHub issue Trigger source with only blocked issues and no comment Trigger",
    scenario: githubLabelTrigger(blockedGithubItem),
    quiet: 0,
    perChange: 1,
  },
  { source: "the Linear issue Trigger source", scenario: linearTracker([]), quiet: 2, perChange: 2 },
  {
    source: "the Linear issue Trigger source with the blockers filter",
    scenario: linearTracker(stackFilter("linear")),
    quiet: 3,
    perChange: 4,
  },
  {
    source: "the Linear labelled reads of 25 labelled issues",
    scenario: linearLabelledReads(isLabelled, (open) => open),
    quiet: 1,
    perChange: 0,
  },
  {
    source: "the Linear labelled reads of 1,500 labelled issues, past two polls of rolling pages",
    scenario: linearLabelledReads(everyItem, pastTwoPollsOfRollingPages),
    quiet: 9,
    perChange: 0,
  },
];

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("provider request counts", () => {
  it.effect.each(budgets)(
    "$source costs $quiet requests on a quiet poll and $perChange more for each change, the same at twice the items",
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

  it.effect.each([
    { blocked: 510, listPages: 6, batches: 11 },
    { blocked: 990, listPages: 10, batches: 20 },
  ])(
    "the first poll of $blocked blocked GitHub issues costs one request for each 50, and two for who added the labels",
    ({ blocked, listPages, batches }) =>
      Effect.gen(function* () {
        yield* TestClock.setTime(pollStartMillis);
        const scenario = yield* githubLabelTrigger(labelledBlockedGithubItem)(blocked);
        const failure = yield* scenario.nextPoll;

        assert.isNull(failure);
        assert.strictEqual(yield* scenario.counted, listPages + batches + loginAndPermissionReads);
      }).pipe(Effect.provide(configLayer)),
    coldReadTimeoutMillis,
  );
});
