import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { type ConditionState, isConditionState, type TriggerEvent } from "../triggers/trigger-source";
import { GitHubClient, type GitHubClientService, type RawPull } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  pullClientLayer,
  pullDetail,
  registryState,
  subscription,
  trustedPull,
} from "./trigger-source-fixtures";

type CheckRuns = Effect.Success<ReturnType<GitHubClientService["listCheckRuns"]>>;
type Comments = Effect.Success<ReturnType<GitHubClientService["listTriggerComments"]>>;

interface PullScript {
  readonly pull: (poll: number, listed: RawPull) => RawPull;
  readonly checks: (poll: number) => CheckRuns;
  readonly comments: (poll: number) => Comments;
  readonly mergeability: (poll: number) => string;
}

const checkRun = (status: string, conclusion: string | null) => [
  { name: "test", status, conclusion, startedAtMillis: 2_500, completedAtMillis: 2_900 },
];
const passing = checkRun("completed", "success");
const failing = checkRun("completed", "failure");
const failedActionsJob = (actionsJobId: number) => failing.map((run) => ({ ...run, actionsJobId }));
const unchanged: PullScript = {
  pull: (_poll, listed) => listed,
  checks: () => passing,
  comments: () => [],
  mergeability: () => "clean",
};
const standingFailure: PullScript = { ...unchanged, checks: () => failing };
const personComment = {
  id: 501,
  authorLogin: "maintainer",
  authorAssociation: "MEMBER",
  body: "Please rename the helper.",
  createdAtMillis: 65_000,
};

const subscriptions = [
  subscription("github.pull-request-checks-failed", "checks"),
  subscription("github.pull-request-conflicts-with-base", "conflicts"),
  subscription("github.new-review-comment-from-person", "review"),
];

interface Report {
  readonly poll: number;
  readonly revisions: string;
}

const revisionsOf = (report: ConditionState | TriggerEvent) =>
  isConditionState(report) ? report.conditions.map(({ revision }) => revision).join(",") : report.revision;

type RequestCounts = ReadonlyMap<number, ReadonlyMap<string, number>>;

const countedAt = (counts: RequestCounts, poll: number, read: string) =>
  new Map(counts).set(poll, new Map(counts.get(poll)).set(read, (counts.get(poll)?.get(read) ?? 0) + 1));

const scenarioOf = (openPulls: number, target: PullScript, baseTip: (poll: number) => string) => {
  const poll = Ref.makeUnsafe(0);
  const requests = Ref.makeUnsafe<RequestCounts>(new Map());
  const reports = Ref.makeUnsafe<ReadonlyArray<Report>>([]);
  const firstPollReported = Deferred.makeUnsafe<void>();
  const scripts = new Map([
    [1, standingFailure],
    [openPulls, target],
  ]);
  const scriptOf = (number: number) => scripts.get(number) ?? unchanged;
  const request = <A>(read: string, response: (poll: number) => A) =>
    Ref.get(poll).pipe(
      Effect.tap((current) => Ref.update(requests, (counts) => countedAt(counts, current, read))),
      Effect.map(response),
    );
  const pullsAt = (current: number) =>
    Array.from({ length: openPulls }, (_, index) =>
      scriptOf(index + 1).pull(current, { ...trustedPull, number: index + 1, headSha: `head-${index + 1}` }),
    );
  const record = Effect.fn("PullRequestReadsTest.record")(function* (report: ConditionState | TriggerEvent) {
    const current = yield* Ref.get(poll);
    yield* Ref.update(reports, (all) => [...all, { poll: current, revisions: revisionsOf(report) }]);
    yield* Deferred.succeed(firstPollReported, undefined);
  });
  const observePolls = Effect.fn("PullRequestReadsTest.observePolls")(function* (polls: number) {
    const source = githubPullRequestTriggerSourceOf(
      yield* GitHubClient,
      Effect.succeed({ ...registryState }),
    );
    const observing = yield* source
      .observe(subscriptions)
      .pipe(Stream.runForEach(record), Effect.forkChild({ startImmediately: true }));
    yield* Deferred.await(firstPollReported);
    yield* Effect.forEach(Array.from({ length: polls - 1 }), () => TestClock.adjust("60 seconds"), {
      concurrency: 1,
      discard: true,
    });
    yield* Fiber.interrupt(observing);
    return {
      requests: yield* Ref.get(requests),
      reports: (yield* Ref.get(reports)).filter((report) => report.poll > 1),
    };
  });
  const client = pullClientLayer({
    listPulls: () => Ref.updateAndGet(poll, (current) => current + 1).pipe(Effect.map(pullsAt)),
    branchTip: (_target, branch) => request(`${branch} tip`, baseTip),
    listCheckRuns: (_target, headSha) =>
      request("checks", (current) => scriptOf(Number(headSha.split("-")[1])).checks(current)),
    getPull: (_target, number) =>
      request("detail", (current) => pullDetail(number, scriptOf(number).mergeability(current))),
    listTriggerComments: (_target, number) =>
      request("comments", (current) => scriptOf(number).comments(current)),
    listReviewComments: () => request("review comments", () => []),
    listReviews: () => request("reviews", () => []),
  });
  return { client, observePolls };
};

const steadyBase = (_poll: number) => "main-1";

const observePolls = (openPulls: number, target: PullScript, polls: number, baseTip = steadyBase) => {
  const scenario = scenarioOf(openPulls, target, baseTip);
  return scenario.observePolls(polls).pipe(Effect.provide(scenario.client));
};

describe("GitHub pull request reads", () => {
  it.effect(
    "requests only the list and the rolling read of the checks and detail of 34 pull requests when 10,000 open pull requests do not change",
    () =>
      Effect.gen(function* () {
        const { requests } = yield* observePolls(10_000, unchanged, 3);

        assert.deepStrictEqual(Object.fromEntries(requests.get(3) ?? []), {
          "main tip": 1,
          checks: 34,
          detail: 34,
        });
      }),
  );

  it.effect(
    "reports a check that runs again on the last of 466 unchanged pull requests within 15 polls",
    () =>
      Effect.gen(function* () {
        const { reports } = yield* observePolls(
          466,
          { ...unchanged, checks: (poll: number) => (poll === 1 ? passing : failing) },
          15,
        );

        assert.deepStrictEqual(reports, [{ poll: 15, revisions: "checks:head-466:test:failure" }]);
      }),
  );

  it.effect.each([
    {
      case: "a check that fails on a head whose checks were still running",
      target: {
        ...unchanged,
        checks: (poll: number) => (poll === 1 ? checkRun("in_progress", null) : failing),
      },
      reported: "checks:head-42:test:failure",
    },
    {
      case: "a new head with its failed checks",
      target: {
        ...unchanged,
        pull: (poll: number, listed: RawPull) =>
          poll === 1 ? listed : { ...listed, headSha: "head-42-2", updatedAtMillis: 61_000 },
        checks: (poll: number) => (poll === 1 ? passing : failing),
      },
      reported: "checks:head-42-2:test:failure",
    },
    {
      case: "a new comment from a person",
      target: {
        ...unchanged,
        pull: (poll: number, listed: RawPull) =>
          poll === 1 ? listed : { ...listed, updatedAtMillis: 65_000 },
        comments: (poll: number) => (poll === 1 ? [] : [personComment]),
      },
      reported: "issue-501",
    },
    {
      case: "a comment that GitHub listed only after the read that saw its update time",
      target: { ...unchanged, comments: (poll: number) => (poll === 1 ? [] : [personComment]) },
      reported: "issue-501",
    },
    {
      case: "a conflict that GitHub computed after it had not",
      target: { ...unchanged, mergeability: (poll: number) => (poll === 1 ? "unknown" : "dirty") },
      reported: "conflict:head-42:base-sha",
    },
    {
      case: "a conflict with a new base on an unchanged head",
      target: {
        ...unchanged,
        pull: (poll: number, listed: RawPull) =>
          poll === 1 ? listed : { ...listed, baseSha: "base-2", updatedAtMillis: 61_000 },
        mergeability: (poll: number) => (poll === 1 ? "clean" : "dirty"),
      },
      reported: "conflict:head-42:base-2",
    },
    {
      case: "a conflict after its base branch moved, on an unchanged pull request",
      target: { ...unchanged, mergeability: (poll: number) => (poll === 1 ? "clean" : "dirty") },
      baseTip: (poll: number) => `main-${poll}`,
      reported: "conflict:head-42:base-sha",
    },
  ])("reports $case in the next poll, outside the rolling read", ({ target, baseTip, reported }) =>
    Effect.gen(function* () {
      const { reports } = yield* observePolls(42, target, 2, baseTip);

      assert.deepStrictEqual(reports, [{ poll: 2, revisions: reported }]);
    }),
  );

  it.effect.each([
    {
      case: "a check that runs again and fails",
      target: { ...unchanged, checks: (poll: number) => (poll === 1 ? passing : failing) },
      reported: "checks:head-42:test:failure",
    },
    {
      case: "a failed GitHub Actions job that runs again and fails again",
      target: { ...unchanged, checks: (poll: number) => failedActionsJob(poll === 1 ? 801 : 802) },
      reported: "checks:head-42:test:failure:802",
    },
    {
      case: "a conflict that GitHub computes again on the same head and base",
      target: { ...unchanged, mergeability: (poll: number) => (poll === 1 ? "clean" : "dirty") },
      reported: "conflict:head-42:base-sha",
    },
  ])("reports $case on an unchanged pull request within one rolling pass", ({ target, reported }) =>
    Effect.gen(function* () {
      const { reports } = yield* observePolls(42, target, 4);

      assert.deepStrictEqual(reports, [{ poll: 3, revisions: reported }]);
    }),
  );
});
