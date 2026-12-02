import { assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient, type GitHubClientService } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import { pullDetail, registryState, subscription, trustedPull } from "./trigger-source-fixtures";

type ListPulls = GitHubClientService["listPulls"];
type GetPull = GitHubClientService["getPull"];

describe("GitHub pull request condition dates", () => {
  const mergeability = ["clean", "dirty", "unknown"];
  const listPulls: Mock<ListPulls> = vi.fn<ListPulls>(() =>
    Effect.succeed([{ ...trustedPull, baseSha: listPulls.mock.calls.length > 3 ? "base-2" : "base-sha" }]),
  );
  const getPullByPoll: Mock<GetPull> = vi.fn<GetPull>((_target, number) =>
    Effect.succeed(pullDetail(number, mergeability[getPullByPoll.mock.calls.length - 1] ?? "dirty")),
  );

  it.effect("dates a failing check by its completion and a conflict by the poll that first saw it", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const observed = yield* githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }))
        .observe([
          subscription("github.pull-request-checks-failed", "checks"),
          subscription("github.pull-request-conflicts-with-base", "conflicts"),
        ])
        .pipe(Stream.take(6), Stream.runCollect, Effect.forkChild({ startImmediately: true }));
      yield* Effect.yieldNow;
      yield* TestClock.adjust("61 seconds");
      yield* TestClock.adjust("61 seconds");
      yield* TestClock.adjust("61 seconds");
      const events = yield* Fiber.join(observed);

      assert.deepStrictEqual(
        [...events].map(({ revision, atMillis }) => [revision, atMillis]),
        [
          ["checks:head-sha:test:failure", 2_900],
          ["checks:head-sha:test:failure", 2_900],
          ["conflict:head-sha:base-sha", 60_000],
          ["checks:head-sha:test:failure", 2_900],
          ["checks:head-sha:test:failure", 2_900],
          ["conflict:head-sha:base-2", 60_000],
        ],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          listPulls,
          listCheckRuns: () =>
            Effect.succeed([
              {
                name: "test",
                status: "completed",
                conclusion: "failure",
                startedAtMillis: 2_500,
                completedAtMillis: 2_900,
              },
            ]),
          getPull: getPullByPoll,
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
      const observe = source
        .observe([
          subscription("github.pull-request-checks-failed", "checks"),
          subscription("github.pull-request-conflicts-with-base", "conflicts"),
        ])
        .pipe(Stream.take(1), Stream.runCollect);
      yield* observe;
      yield* TestClock.adjust("10 seconds");
      const restarted = yield* source
        .observe([subscription("github.pull-request-conflicts-with-base", "conflicts")])
        .pipe(
          Stream.filter(({ revision }) => revision.startsWith("conflict:")),
          Stream.take(1),
          Stream.runCollect,
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      const events = yield* Fiber.join(restarted);

      assert.deepStrictEqual(
        [...events].map(({ revision, atMillis }) => [revision, atMillis]),
        [["conflict:head-sha:base-sha", 70_000]],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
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
});
