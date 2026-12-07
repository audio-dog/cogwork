import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { type ConditionState, isConditionState, type TriggerEvent } from "../trigger-source";
import { GitHubClient, type GitHubClientService, type RawPull } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  collaboratorPermission,
  noStackedOn,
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
}

const checkRun = (status: string, conclusion: string | null) => [
  { name: "test", status, conclusion, startedAtMillis: 2_500, completedAtMillis: 2_900 },
];
const passing = checkRun("completed", "success");
const failing = checkRun("completed", "failure");
const unchanged: PullScript = { pull: (_poll, listed) => listed, checks: () => passing, comments: () => [] };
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

const scenarioOf = (openPulls: number, target: PullScript) => {
  const poll = Ref.makeUnsafe(0);
  const requests = Ref.makeUnsafe<Readonly<Record<string, number>>>({});
  const reports = Ref.makeUnsafe<ReadonlyArray<Report>>([]);
  const firstPollReported = Deferred.makeUnsafe<void>();
  const scripts = new Map([
    [1, standingFailure],
    [openPulls, target],
  ]);
  const scriptOf = (number: number) => scripts.get(number) ?? unchanged;
  const request = <A>(read: string, response: (poll: number) => A) =>
    Ref.get(poll).pipe(
      Effect.tap((current) =>
        Ref.update(requests, (counts) => ({
          ...counts,
          [`${current}:${read}`]: (counts[`${current}:${read}`] ?? 0) + 1,
        })),
      ),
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
      noStackedOn,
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
  const client = Layer.mock(GitHubClient, {
    authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
    collaboratorPermission,
    listPulls: () => Ref.updateAndGet(poll, (current) => current + 1).pipe(Effect.map(pullsAt)),
    listCheckRuns: (_target, headSha) =>
      request("checks", (current) => scriptOf(Number(headSha.split("-")[1])).checks(current)),
    getPull: (_target, number) => request("detail", () => pullDetail(number, "clean")),
    listTriggerComments: (_target, number) =>
      request("comments", (current) => scriptOf(number).comments(current)),
    listReviewComments: () => request("review comments", () => []),
    listReviews: () => request("reviews", () => []),
  });
  return { client, observePolls };
};

const observePolls = (openPulls: number, target: PullScript, polls: number) => {
  const scenario = scenarioOf(openPulls, target);
  return scenario.observePolls(polls).pipe(Effect.provide(scenario.client));
};

const countsAt = (requests: Readonly<Record<string, number>>, poll: number) =>
  Object.fromEntries(
    Object.entries(requests).flatMap(([key, count]) =>
      key.startsWith(`${poll}:`) ? [[key.slice(`${poll}:`.length), count]] : [],
    ),
  );

describe("GitHub pull request reads", () => {
  it.effect(
    "requests only the list and a rolling full read of 14 pull requests when 10,000 open pull requests do not change",
    () =>
      Effect.gen(function* () {
        const { requests } = yield* observePolls(10_000, unchanged, 2);

        assert.deepStrictEqual(countsAt(requests, 2), {
          checks: 14,
          detail: 14,
          comments: 14,
          "review comments": 14,
          reviews: 14,
        });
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
  ])("reports $case in the next poll, outside the rolling full read", ({ target, reported }) =>
    Effect.gen(function* () {
      const { reports } = yield* observePolls(42, target, 2);

      assert.deepStrictEqual(reports, [{ poll: 2, revisions: reported }]);
    }),
  );

  it.effect(
    "reports a check that runs again and fails on an unchanged, settled head within one rolling full pass",
    () =>
      Effect.gen(function* () {
        const target = { ...unchanged, checks: (poll: number) => (poll === 1 ? passing : failing) };
        const { reports } = yield* observePolls(42, target, 4);

        assert.deepStrictEqual(reports, [{ poll: 3, revisions: "checks:head-42:test:failure" }]);
      }),
  );
});
