import { IssueTrackerError, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { triggerEventsOf } from "../tracker-trigger-source-fixtures";
import type { ConditionState, TriggerEvent } from "../trigger-source";
import { GitHubClient, type GitHubClientService } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  collaboratorPermission,
  conditionsOf,
  pullClientLayer,
  steadyBranchTip,
  pullDetail,
  reviewTrigger,
  registryState,
  subscription,
  trustedPull,
  workflow,
  workspaceId,
  noStackedOn,
} from "./trigger-source-fixtures";

type ListCheckRuns = GitHubClientService["listCheckRuns"];

describe("GitHub Trigger sources", () => {
  it.effect("keys pull conditions by head and base revisions", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      );
      const reports = yield* source
        .observe([
          subscription("github.pull-request-checks-failed", "checks"),
          subscription("github.pull-request-conflicts-with-base", "conflicts"),
        ])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(conditionsOf(reports), [
        [
          ["checks:head-sha:test:failure", 3_000],
          ["conflict:head-sha:base-sha", 3_000],
        ],
      ]);
      assert.deepStrictEqual(
        reports[0]?.key,
        WorkItemRef.cases.PullRequest.make({
          workspace: workspaceId,
          number: 10,
        }),
      );
    }).pipe(Effect.provide(pullClientLayer())),
  );

  const quietPull = { ...trustedPull, number: 12, headSha: "quiet-sha" };
  const getPull = vi.fn<GitHubClientService["getPull"]>((_target, number) =>
    Effect.succeed(pullDetail(number, "clean")),
  );
  const listPullFiles = vi.fn<GitHubClientService["listPullFiles"]>(() => Effect.succeed([]));

  it.effect("reads no changed files on a poll and reads each pull once per poll", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }), noStackedOn)
        .observe([
          subscription("github.pull-request-checks-failed", "checks"),
          subscription("github.pull-request-conflicts-with-base", "conflicts"),
        ])
        .pipe(Stream.take(1), Stream.runCollect);

      assert.deepStrictEqual(
        getPull.mock.calls.map(([, number]) => number).toSorted((left, right) => left - right),
        [10, 12],
      );
      assert.deepStrictEqual(listPullFiles.mock.calls, []);
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          collaboratorPermission,
          branchTip: steadyBranchTip,
          listPulls: () => Effect.succeed([quietPull, trustedPull]),
          listCheckRuns: (_target, sha) =>
            Effect.succeed([
              {
                name: "test",
                status: "completed",
                conclusion: sha === "quiet-sha" ? "success" : "failure",
                startedAtMillis: 2_500,
              },
            ]),
          getPull,
          listPullFiles,
          listTriggerComments: () => Effect.succeed([]),
          listReviewComments: () => Effect.succeed([]),
          listReviews: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  const failedPull = { ...trustedPull, number: 12, headSha: "failed-sha", updatedAtMillis: 50_000 };
  const healthyPull = { ...trustedPull, number: 13, headSha: "healthy-sha", updatedAtMillis: 50_000 };
  const failedPullReads = { count: 0 };
  const pullCommentsFailingOnce: GitHubClientService["listTriggerComments"] = (_target, number) => {
    if (number === 12) failedPullReads.count += 1;
    const fails = number === 12 && failedPullReads.count === 1;
    if (fails) {
      return Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "pull read failed" }));
    }
    return Effect.succeed([
      {
        id: number,
        authorLogin: "maintainer",
        authorAssociation: "MEMBER",
        body: "please fix",
        createdAtMillis: 40_000 + number,
      },
    ]);
  };

  const pullRequest = (number: number) => ({
    _tag: "PullRequest" as const,
    workspace: workspaceId,
    number,
  });

  const reviewCommentsOverTwoPolls = Effect.fn("GitHubPullRequestTest.reviewCommentsOverTwoPolls")(
    function* () {
      yield* TestClock.setTime(100_000);
      const client = yield* GitHubClient;
      const emitted = yield* Ref.make<ReadonlyArray<readonly [TriggerEvent["key"], string]>>([]);
      const health = yield* Ref.make<ReadonlyArray<string | null>>([]);
      const observing = yield* githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      )
        .observe([subscription("github.new-review-comment-from-person", "review")], undefined, (message) =>
          Ref.update(health, (messages) => [...messages, message]),
        )
        .pipe(
          Stream.runForEach((report) =>
            Ref.update(emitted, (events) => [
              ...events,
              ...triggerEventsOf([report]).map(({ key, revision }) => [key, revision] as const),
            ]),
          ),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("60 seconds");
      yield* Effect.yieldNow;
      yield* Fiber.interrupt(observing);
      return { emitted: yield* Ref.get(emitted), health: yield* Ref.get(health) };
    },
  );

  const reviewCommentClient = (overrides: Partial<GitHubClientService>) =>
    Layer.mock(GitHubClient, {
      authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
      collaboratorPermission,
      branchTip: steadyBranchTip,
      listCheckRuns: () => Effect.succeed([]),
      getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
      listPullFiles: () => Effect.succeed([]),
      listReviewComments: () => Effect.succeed([]),
      listReviews: () => Effect.succeed([]),
      ...overrides,
    });

  it.effect(
    "reports a failed pull request read in health and emits its review comment on the next poll though the pull did not change",
    () =>
      Effect.gen(function* () {
        const { emitted, health } = yield* reviewCommentsOverTwoPolls();

        assert.deepStrictEqual(emitted, [
          [pullRequest(13), "issue-13"],
          [pullRequest(12), "issue-12"],
          [pullRequest(13), "issue-13"],
        ]);
        assert.deepStrictEqual(health, [
          "pull request #12: pull read failed (workspace github-workspace)",
          null,
        ]);
      }).pipe(
        Effect.provide(
          reviewCommentClient({
            listPulls: () => Effect.succeed([failedPull, healthyPull]),
            listTriggerComments: pullCommentsFailingOnce,
          }),
        ),
      ),
  );

  const readerPull = { ...trustedPull, number: 14, authorLogin: "org-reader", headSha: "reader-sha" };
  const commentsFromMaintainerAndTriager: GitHubClientService["listTriggerComments"] = (_target, number) =>
    Effect.succeed([
      {
        id: number * 10 + 1,
        authorLogin: "maintainer",
        authorAssociation: "MEMBER",
        body: "please fix",
        createdAtMillis: 40_000,
      },
      {
        id: number * 10 + 2,
        authorLogin: "triager",
        authorAssociation: "COLLABORATOR",
        body: "please fix this too",
        createdAtMillis: 40_001,
      },
    ]);

  it.effect(
    "starts review comment Triggers only from a pull request and a comment whose author has write access",
    () =>
      Effect.gen(function* () {
        const { emitted } = yield* reviewCommentsOverTwoPolls();

        assert.deepStrictEqual(emitted, [[pullRequest(10), "issue-101"]]);
      }).pipe(
        Effect.provide(
          reviewCommentClient({
            listPulls: () => Effect.succeed([readerPull, trustedPull]),
            listTriggerComments: commentsFromMaintainerAndTriager,
          }),
        ),
      ),
  );

  const permissionFailingOnce = vi
    .fn<GitHubClientService["collaboratorPermission"]>(collaboratorPermission)
    .mockReturnValueOnce(
      Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "permission read failed" })),
    );

  it.effect("reports a failed permission read in health and emits the trusted comment on the next poll", () =>
    Effect.gen(function* () {
      const { emitted, health } = yield* reviewCommentsOverTwoPolls();

      assert.deepStrictEqual(emitted, [[pullRequest(10), "issue-101"]]);
      assert.deepStrictEqual(health, [
        "pull request #10: permission read failed (workspace github-workspace)",
        null,
      ]);
    }).pipe(
      Effect.provide(
        reviewCommentClient({
          collaboratorPermission: permissionFailingOnce,
          listPulls: () => Effect.succeed([trustedPull]),
          listTriggerComments: commentsFromMaintainerAndTriager,
        }),
      ),
    ),
  );

  const checksFailingFromSecondPoll: Mock<ListCheckRuns> = vi.fn<ListCheckRuns>((_target, sha) =>
    Effect.succeed([
      {
        name: "test",
        status: "completed",
        conclusion:
          sha === "head-sha" &&
          checksFailingFromSecondPoll.mock.calls.filter(([, current]) => current === "head-sha").length > 1
            ? "failure"
            : "success",
        startedAtMillis: 2_500,
      },
    ]),
  );

  it.effect("polls pull conditions when the pull watermark does not move", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      );
      const observed = yield* source
        .observe([subscription("github.pull-request-checks-failed", "checks")])
        .pipe(
          Stream.take(1),
          Stream.runCollect,
          Effect.timeoutOption("61 seconds"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("61 seconds");
      const result = yield* Fiber.join(observed);

      assert.deepStrictEqual(conditionsOf(Option.getOrElse(result, () => [])), [
        [["checks:head-sha:test:failure", 3_000]],
      ]);
      assert.strictEqual(
        checksFailingFromSecondPoll.mock.calls.filter(([, sha]) => sha === "head-sha").length,
        2,
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          collaboratorPermission,
          branchTip: steadyBranchTip,
          listPulls: () =>
            Effect.succeed([
              trustedPull,
              {
                ...trustedPull,
                number: 12,
                headSha: "new-head-sha",
                updatedAtMillis: 100_000,
              },
            ]),
          listCheckRuns: checksFailingFromSecondPoll,
          getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
          listPullFiles: () => Effect.succeed([]),
          listTriggerComments: () => Effect.succeed([]),
          listReviewComments: () => Effect.succeed([]),
          listReviews: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  it.effect("carries the pull request's ownership on its Condition state and occurrence events", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      );
      const reports = yield* source
        .observe([
          subscription("github.pull-request-checks-failed", "checks"),
          subscription("github.new-review-comment-from-person", "review"),
        ])
        .pipe(Stream.take(2), Stream.runCollect);

      const ownership = { author: "maintainer", headRef: "7-work", closingIssueNumbers: [7] };
      assert.deepStrictEqual(
        [...reports].map(({ pullRequest }) => pullRequest),
        [ownership, ownership],
      );
    }).pipe(Effect.provide(pullClientLayer())),
  );

  it.effect("carries review bodies in occurrence prose", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      );
      const events = triggerEventsOf(
        yield* source
          .observe([subscription("github.new-review-comment-from-person", "review")])
          .pipe(Stream.take(1), Stream.runCollect),
      );

      assert.strictEqual(events[0]?.revision, "review-88");
      assert.deepStrictEqual(events[0]?.target, {
        workflow,
        trigger: reviewTrigger,
      });
    }).pipe(Effect.provide(pullClientLayer())),
  );

  const commentsLayer = (count: number) =>
    pullClientLayer({
      listTriggerComments: () =>
        Effect.succeed(
          Array.from({ length: count }, (_, index) => ({
            id: index + 1,
            authorLogin: "maintainer",
            authorAssociation: "MEMBER",
            body: `comment ${index + 1}`,
            createdAtMillis: 2_000 + index,
          })),
        ),
      listReviews: () => Effect.succeed([]),
    });

  const revisionsOf = (reports: Iterable<ConditionState | TriggerEvent>) =>
    triggerEventsOf(reports).map(({ revision }) => revision);

  it.effect("emits every occurrence of one poll before the next poll interval", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const observed = yield* githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      )
        .observe([subscription("github.new-review-comment-from-person", "review")])
        .pipe(
          Stream.take(120),
          Stream.runCollect,
          Effect.timeoutOption("1 second"),
          Effect.forkChild({ startImmediately: true }),
        );
      yield* Effect.yieldNow;
      yield* TestClock.adjust("1 second");

      assert.lengthOf(
        Option.getOrElse(yield* Fiber.join(observed), () => []),
        120,
      );
    }).pipe(Effect.provide(commentsLayer(120))),
  );

  it.effect("emits again after an interrupt only the occurrences that observation had not admitted", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(
        client,
        Effect.succeed({ ...registryState }),
        noStackedOn,
      );
      const subscriptions = [subscription("github.new-review-comment-from-person", "review")];
      const admitted = yield* Ref.make<ReadonlyArray<string>>([]);
      const admitting = yield* Deferred.make<void>();
      const neverAdmitted = yield* Deferred.make<void>();
      const admit = (report: ConditionState | TriggerEvent) =>
        revisionsOf([report])[0] === "issue-2"
          ? Effect.andThen(Deferred.succeed(admitting, undefined), Deferred.await(neverAdmitted))
          : Ref.update(admitted, (current) => [...current, ...revisionsOf([report])]);
      const interrupted = yield* source
        .observe(subscriptions)
        .pipe(Stream.runForEach(admit), Effect.forkChild({ startImmediately: true }));
      yield* Deferred.await(admitting);
      yield* Fiber.interrupt(interrupted);

      const resumed = yield* source.observe(subscriptions).pipe(Stream.take(2), Stream.runCollect);

      assert.deepStrictEqual(
        [...(yield* Ref.get(admitted)), ...revisionsOf(resumed)],
        ["issue-1", "issue-2", "issue-3"],
      );
    }).pipe(Effect.provide(commentsLayer(3))),
  );
});
