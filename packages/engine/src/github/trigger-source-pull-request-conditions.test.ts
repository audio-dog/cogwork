import { assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { ConditionState, TriggerEvent } from "../trigger-source";
import { GitHubClient, type GitHubClientService } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  collaboratorPermission,
  conditionsOf,
  pullDetail,
  registryState,
  subscription,
  trustedPull,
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
});
