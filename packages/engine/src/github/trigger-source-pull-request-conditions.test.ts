import { assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { PullRequestStack, PullRequestState } from "../source-control";
import type { ConditionState, TriggerEvent } from "../triggers/trigger-source";
import { GitHubClient, type GitHubClientService, type RawPull } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  collaboratorPermission,
  conditionsOf,
  pullDetail,
  registryState,
  subscription,
  trustedPull,
  pullClientLayer,
  steadyBranchTip,
} from "./trigger-source-fixtures";

type ListPulls = GitHubClientService["listPulls"];
type GetPull = GitHubClientService["getPull"];

const conditionSubscriptions = [
  subscription("github.pull-request-checks-failed", "checks"),
  subscription("github.pull-request-conflicts-with-base", "conflicts"),
];

describe("GitHub pull request Condition state", () => {
  const polls = [
    { mergeability: "clean", conclusion: "failure", baseSha: "base-sha" },
    { mergeability: "dirty", conclusion: "failure", baseSha: "base-sha" },
    { mergeability: "unknown", conclusion: "failure", baseSha: "base-sha" },
    { mergeability: "dirty", conclusion: "failure", baseSha: "base-2" },
    { mergeability: "dirty", conclusion: "failure", baseSha: "base-2" },
    { mergeability: "unknown", conclusion: "failure", baseSha: "base-3" },
    { mergeability: "dirty", conclusion: "failure", baseSha: "base-3" },
    { mergeability: "clean", conclusion: "failure", baseSha: "base-3" },
    { mergeability: "clean", conclusion: "success", baseSha: "base-3" },
    { mergeability: "clean", conclusion: "success", baseSha: "base-3" },
  ];
  const listPulls: Mock<ListPulls> = vi.fn<ListPulls>(() =>
    Effect.succeed([{ ...trustedPull, baseSha: currentPoll().baseSha }]),
  );
  const currentPoll = () => polls[listPulls.mock.calls.length - 1] ?? polls[0];

  it.effect(
    "reports a pull request's Condition state only when it changes, and keeps a conflict while GitHub recomputes the same head and base",
    () =>
      Effect.gen(function* () {
        const client = yield* GitHubClient;
        const reports = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
        const observing = yield* githubPullRequestTriggerSourceOf(
          client,
          Effect.succeed({ ...registryState }),
        )
          .observe(conditionSubscriptions)
          .pipe(
            Stream.runForEach((report) => Ref.update(reports, (current) => [...current, report])),
            Effect.forkChild({ startImmediately: true }),
          );
        yield* Effect.yieldNow;
        yield* Effect.forEach(polls.slice(1), () => TestClock.adjust("60 seconds"), {
          concurrency: 1,
          discard: true,
        });
        yield* Fiber.interrupt(observing);

        const checks = ["checks:head-sha:test:failure", 2_900] as const;
        assert.deepStrictEqual(conditionsOf(yield* Ref.get(reports)), [
          [checks],
          [checks, ["conflict:head-sha:base-sha", 60_000]],
          [checks, ["conflict:head-sha:base-2", 60_000]],
          [checks],
          [checks, ["conflict:head-sha:base-3", 60_000]],
          [checks],
          [],
        ]);
      }).pipe(
        Effect.provide(
          Layer.mock(GitHubClient, {
            authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
            collaboratorPermission,
            branchTip: steadyBranchTip,
            listPulls,
            listCheckRuns: () =>
              Effect.succeed([
                {
                  name: "test",
                  status: "completed",
                  conclusion: currentPoll().conclusion,
                  startedAtMillis: 2_500,
                  completedAtMillis: 2_900,
                },
              ]),
            getPull: (_target, number) => Effect.succeed(pullDetail(number, currentPoll().mergeability)),
            listPullFiles: () => Effect.succeed([]),
            listTriggerComments: () => Effect.succeed([]),
            listReviewComments: () => Effect.succeed([]),
            listReviews: () => Effect.succeed([]),
          }),
        ),
      ),
  );

  const checkRun = (name: string, conclusion: string, startedAtMillis: number) => ({
    name,
    status: "completed",
    conclusion,
    startedAtMillis,
    completedAtMillis: startedAtMillis + 1,
  });

  it.effect("does not report a cancelled check that a later run of the same check replaced", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const reports = yield* githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }))
        .observe(conditionSubscriptions)
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(conditionsOf(reports), [[["checks:head-sha:test:failure", 11]]]);
    }).pipe(
      Effect.provide(
        pullClientLayer({
          listPulls: () => Effect.succeed([trustedPull]),
          getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
          listCheckRuns: () =>
            Effect.succeed([
              checkRun("prototype-states", "success", 20),
              checkRun("prototype-states", "cancelled", 1),
              checkRun("test", "failure", 10),
            ]),
        }),
      ),
    ),
  );

  const getPullCleanThenDirty: Mock<GetPull> = vi.fn<GetPull>((_target, number) =>
    Effect.succeed(pullDetail(number, getPullCleanThenDirty.mock.calls.length > 1 ? "dirty" : "clean")),
  );

  it.effect("remembers a clean pull across a restarted observation", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
      yield* source.observe(conditionSubscriptions).pipe(Stream.take(1), Stream.runDrain);
      yield* TestClock.adjust("10 seconds");
      const restarted = yield* source
        .observe([subscription("github.pull-request-conflicts-with-base", "conflicts")])
        .pipe(
          Stream.filter((report) =>
            conditionsOf([report])
              .flat()
              .some(([revision]) => revision.startsWith("conflict:")),
          ),
          Stream.take(1),
          Stream.runCollect,
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");

      assert.deepStrictEqual(conditionsOf(yield* Fiber.join(restarted)), [
        [["conflict:head-sha:base-sha", 70_000]],
      ]);
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          collaboratorPermission,
          branchTip: steadyBranchTip,
          listPulls: () => Effect.succeed([trustedPull]),
          listCheckRuns: () =>
            Effect.succeed([
              { name: "test", status: "completed", conclusion: "failure", startedAtMillis: 2_500 },
            ]),
          getPull: getPullCleanThenDirty,
          listPullFiles: () => Effect.succeed([]),
          listTriggerComments: () => Effect.succeed([]),
          listReviewComments: () => Effect.succeed([]),
          listReviews: () => Effect.succeed([]),
        }),
      ),
    ),
  );
  const checksPassingAfterFirstRead: Mock<GitHubClientService["listCheckRuns"]> = vi.fn<
    GitHubClientService["listCheckRuns"]
  >(() =>
    Effect.succeed([
      {
        name: "test",
        status: "completed",
        conclusion: checksPassingAfterFirstRead.mock.calls.length > 1 ? "success" : "failure",
        startedAtMillis: 2_500,
      },
    ]),
  );

  it.effect("ends, in a restarted observation, a condition that stopped holding before it", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
      const checks = [subscription("github.pull-request-checks-failed", "checks")];
      const first = yield* source.observe(checks).pipe(Stream.take(1), Stream.runCollect);
      const restarted = yield* source
        .observe(checks)
        .pipe(
          Stream.drop(1),
          Stream.take(1),
          Stream.runCollect,
          Effect.timeoutOption("2 minutes"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("2 minutes");

      assert.deepStrictEqual(
        [conditionsOf(first), conditionsOf(Option.getOrElse(yield* Fiber.join(restarted), () => []))],
        [[[["checks:head-sha:test:failure", 3_000]]], [[]]],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          collaboratorPermission,
          branchTip: steadyBranchTip,
          listPulls: () => Effect.succeed([trustedPull]),
          listCheckRuns: checksPassingAfterFirstRead,
          getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
          listPullFiles: () => Effect.succeed([]),
          listTriggerComments: () => Effect.succeed([]),
          listReviewComments: () => Effect.succeed([]),
          listReviews: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  const behindMerged = [subscription("github.pull-request-behind-merged-pull-request", "behind-merged")];
  const stackOf = (position: number): PullRequestStack => ({ number: 3, position, size: position });
  const stackedPull = (position: number, number = trustedPull.number): RawPull => ({
    ...trustedPull,
    number,
    authorLogin: "cogwork[bot]",
    stack: stackOf(position),
  });
  const below = (state: "open" | "closed" | "merged") =>
    Effect.succeed<PullRequestState>(
      state === "merged"
        ? { headBranch: "6-work", baseBranch: "main", state, mergeCommit: "merge-sha", mergedAtMillis: 2_000 }
        : { headBranch: "6-work", baseBranch: "main", state },
    );
  const behindMergedClient = (
    pulls: () => Array<RawPull>,
    belowRead: Effect.Effect<PullRequestState>,
    containedCommits: ReadonlyArray<string>,
  ) =>
    pullClientLayer({
      listPulls: () => Effect.succeed(pulls()),
      stackPullRequests: (_target, stack) =>
        stack === 3 ? Effect.succeed([5, 6, 10]) : Effect.die(`read of stack ${stack}`),
      getPullState: (_target, number) =>
        number === 6 ? belowRead : Effect.die(`read of pull request #${number}`),
      containsCommit: (_target, headSha, commit) =>
        Effect.succeed(containedCommits.includes(`${commit}...${headSha}`)),
    });

  const firstBehindMergedPoll = Effect.fn("test.firstBehindMergedPoll")(function* () {
    const client = yield* GitHubClient;
    const firstPoll = yield* githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }))
      .observe(behindMerged)
      .pipe(
        Stream.take(1),
        Stream.runCollect,
        Effect.timeoutOption("30 seconds"),
        Effect.forkChild({ startImmediately: true }),
      );
    yield* Effect.yieldNow;
    yield* TestClock.adjust("30 seconds");
    return conditionsOf(Option.getOrElse(yield* Fiber.join(firstPoll), () => []));
  });

  it.effect.each([
    {
      case: "reports a pull request whose pull request below in GitHub's stack merged and whose head lacks the merge commit",
      pull: stackedPull(3),
      below: below("merged"),
      contained: [],
      conditions: [[["behind-merged:head-sha:base-sha", 2_000] as const]],
    },
    {
      case: "reads the pull request below from the stack's own list when the position of the pull request is stale",
      pull: stackedPull(2),
      below: below("merged"),
      contained: [],
      conditions: [[["behind-merged:head-sha:base-sha", 2_000] as const]],
    },
    {
      case: "reports nothing when GitHub rewrote the branch onto the merge commit",
      pull: stackedPull(3),
      below: below("merged"),
      contained: ["merge-sha...head-sha"],
      conditions: [],
    },
    {
      case: "reports nothing while the pull request below is open",
      pull: stackedPull(3),
      below: below("open"),
      contained: [],
      conditions: [],
    },
    {
      case: "reports nothing when the pull request below closed unmerged",
      pull: stackedPull(3),
      below: below("closed"),
      contained: [],
      conditions: [],
    },
    {
      case: "reports nothing for the bottom pull request of a stack",
      pull: stackedPull(1),
      below: below("merged"),
      contained: [],
      conditions: [],
    },
    {
      case: "reports nothing for a pull request that another person opened",
      pull: { ...trustedPull, stack: stackOf(3) },
      below: below("merged"),
      contained: [],
      conditions: [],
    },
    {
      case: "reports nothing for a pull request in no stack",
      pull: { ...trustedPull, authorLogin: "cogwork[bot]" },
      below: below("merged"),
      contained: [],
      conditions: [],
    },
  ])("$case", ({ pull, below: belowRead, contained, conditions }) =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* firstBehindMergedPoll(), conditions);
    }).pipe(Effect.provide(behindMergedClient(() => [pull], belowRead, contained))),
  );

  const movingPolls = [
    { headSha: "head-sha", baseSha: "base-sha" },
    { headSha: "head-sha", baseSha: "base-sha" },
    { headSha: "head-2", baseSha: "base-sha" },
    { headSha: "head-2", baseSha: "base-2" },
  ];
  const listMovingPulls: Mock<() => Array<RawPull>> = vi.fn<() => Array<RawPull>>(() => [
    {
      ...trustedPull,
      authorLogin: "cogwork[bot]",
      stack: stackOf(3),
      ...(movingPolls[listMovingPulls.mock.calls.length - 1] ?? movingPolls[0]),
    },
  ]);

  it.effect(
    "gives a pull request behind a merged pull request a new revision for each new head or base",
    () =>
      Effect.gen(function* () {
        const client = yield* GitHubClient;
        const reports = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
        const observing = yield* githubPullRequestTriggerSourceOf(
          client,
          Effect.succeed({ ...registryState }),
        )
          .observe(behindMerged)
          .pipe(
            Stream.runForEach((report) => Ref.update(reports, (current) => [...current, report])),
            Effect.forkChild({ startImmediately: true }),
          );
        yield* Effect.yieldNow;
        yield* Effect.forEach(movingPolls.slice(1), () => TestClock.adjust("60 seconds"), {
          concurrency: 1,
          discard: true,
        });
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(conditionsOf(yield* Ref.get(reports)), [
          [["behind-merged:head-sha:base-sha", 2_000]],
          [["behind-merged:head-2:base-sha", 2_000]],
          [["behind-merged:head-2:base-2", 2_000]],
        ]);
      }).pipe(Effect.provide(behindMergedClient(listMovingPulls, below("merged"), []))),
  );

  const readStack = vi.fn<GitHubClientService["stackPullRequests"]>(() => Effect.succeed([5, 6, 10]));
  const readBelow = vi.fn<GitHubClientService["getPullState"]>(() => below("merged"));

  it.effect(
    "reads a stack once in a poll and reads no state for a pull request below that the poll lists as open",
    () =>
      Effect.gen(function* () {
        const conditions = yield* firstBehindMergedPoll();

        assert.deepStrictEqual(
          {
            stacks: readStack.mock.calls.map(([, stack]) => stack),
            below: readBelow.mock.calls.map(([, number]) => number),
            conditions,
          },
          { stacks: [3], below: [5], conditions: [[["behind-merged:head-sha:base-sha", 2_000]]] },
        );
      }).pipe(
        Effect.provide(
          pullClientLayer({
            listPulls: () => Effect.succeed([stackedPull(2, 6), stackedPull(3)]),
            stackPullRequests: readStack,
            getPullState: readBelow,
            containsCommit: () => Effect.succeed(false),
          }),
        ),
      ),
  );

  const headsByPoll = ["head-sha", "head-sha", "head-sha", "head-2"];
  const listRebasedPull: Mock<() => Array<RawPull>> = vi.fn<() => Array<RawPull>>(() => [
    {
      ...trustedPull,
      authorLogin: "cogwork[bot]",
      stack: stackOf(3),
      headSha: headsByPoll[listRebasedPull.mock.calls.length - 1] ?? "head-sha",
    },
  ]);
  const readMergedBelow = vi.fn<GitHubClientService["getPullState"]>(() => below("merged"));
  const readContainment = vi.fn<GitHubClientService["containsCommit"]>((_target, headSha) =>
    Effect.succeed(headSha === "head-2"),
  );

  it.effect(
    "reads the merged pull request below once, and whether a head holds its merge commit once for each head",
    () =>
      Effect.gen(function* () {
        const client = yield* GitHubClient;
        const reports = yield* Ref.make<ReadonlyArray<ConditionState | TriggerEvent>>([]);
        const observing = yield* githubPullRequestTriggerSourceOf(
          client,
          Effect.succeed({ ...registryState }),
        )
          .observe(behindMerged)
          .pipe(
            Stream.runForEach((report) => Ref.update(reports, (current) => [...current, report])),
            Effect.forkChild({ startImmediately: true }),
          );
        yield* Effect.yieldNow;
        yield* Effect.forEach(headsByPoll.slice(1), () => TestClock.adjust("60 seconds"), {
          concurrency: 1,
          discard: true,
        });
        yield* Fiber.interrupt(observing);

        assert.deepStrictEqual(
          {
            below: readMergedBelow.mock.calls.map(([, number]) => number),
            contained: readContainment.mock.calls.map(([, headSha]) => headSha),
            conditions: conditionsOf(yield* Ref.get(reports)),
          },
          {
            below: [6],
            contained: ["head-sha", "head-2"],
            conditions: [[["behind-merged:head-sha:base-sha", 2_000]], []],
          },
        );
      }).pipe(
        Effect.provide(
          pullClientLayer({
            listPulls: () => Effect.succeed(listRebasedPull()),
            stackPullRequests: () => Effect.succeed([5, 6, 10]),
            getPullState: readMergedBelow,
            containsCommit: readContainment,
          }),
        ),
      ),
  );
});
