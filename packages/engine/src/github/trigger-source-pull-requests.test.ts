import { Cause, IssueTrackerError, WorkflowCatalogKey, WorkItemRef } from "@cogwork/contracts";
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
import { type ConditionState, ItemRead, type TriggerEvent } from "../trigger-source";
import { GitHubClient, type GitHubClientService } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  conditionsOf,
  pullClientLayer,
  pullDetail,
  reviewTrigger,
  registryState,
  subscription,
  trustedPull,
  workflow,
  workspaceId,
} from "./trigger-source-fixtures";

type ListCheckRuns = GitHubClientService["listCheckRuns"];

const pullRequestEventOf = (entry: string, revision: string): TriggerEvent => ({
  key: WorkItemRef.cases.PullRequest.make({ workspace: workspaceId, number: 10 }),
  revision,
  cause: Cause.cases.Unknown.make({}),
  atMillis: 3_000,
  entry: WorkflowCatalogKey.make(entry),
  workspace: workspaceId,
});
const checksFailedEvent = pullRequestEventOf(
  "github.pull-request-checks-failed",
  "checks:head-sha:test:failure",
);
const conflictsEvent = pullRequestEventOf(
  "github.pull-request-conflicts-with-base",
  "conflict:head-sha:base-sha",
);
const reviewCommentEvent = pullRequestEventOf("github.new-review-comment-from-person", "review-88");

const readPullRequest = Effect.fn("GitHubPullRequestTest.readPullRequest")(function* (event: TriggerEvent) {
  const client = yield* GitHubClient;
  const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
  const read = source.readItem?.(event, subscription(event.entry, "trigger"));
  return yield* read ?? Effect.die("the pull request source has no read of one item");
});

const bodyOf = (read: ItemRead) => (ItemRead.$is("Current")(read) ? read.workContext.body : "");

describe("GitHub Trigger sources", () => {
  it.effect("keys pull conditions by head and base revisions", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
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

  it.effect(
    "freezes the failed check, mergeability, refs and changed files in pull request Work Context",
    () =>
      Effect.gen(function* () {
        const body = bodyOf(yield* readPullRequest(checksFailedEvent));

        assert.include(
          body,
          "- test: completed, failure, https://github.com/acme/example/actions/runs/1\n  - Title: 1 test failed\n  - Summary:\n    expected 1 to equal 2",
        );
        assert.include(body, "## Description\n    Pull request description");
        assert.include(body, "## Mergeability\ndirty, conflicts with base");
        assert.include(body, "- Head: 7-work@head-sha\n- Base: main@base-sha");
        assert.include(body, "## Changed files\n- src/index.ts (modified, +3 -1)");
        assert.notInclude(body, "secret patch");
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
      yield* githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }))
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

  it.effect("reads a pull request whose changed files read fails, with its changed files unavailable", () =>
    Effect.gen(function* () {
      assert.include(bodyOf(yield* readPullRequest(checksFailedEvent)), "## Changed files\nunavailable");
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          listPulls: () => Effect.succeed([trustedPull]),
          listCheckRuns: () =>
            Effect.succeed([
              { name: "test", status: "completed", conclusion: "failure", startedAtMillis: 2_500 },
            ]),
          getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
          listPullFiles: () =>
            Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "compare timed out" })),
          listTriggerComments: () => Effect.succeed([]),
          listReviewComments: () => Effect.succeed([]),
          listReviews: () => Effect.succeed([]),
        }),
      ),
    ),
  );

  const getActionsJobLogExcerpt = vi.fn<GitHubClientService["getActionsJobLogExcerpt"]>((_target, jobId) =>
    jobId === 801
      ? Effect.succeed(" FAIL  src/index.test.ts > adds\nAssertionError: expected 3 to equal 4")
      : Effect.fail(new IssueTrackerError({ reason: "unavailable", message: "log read failed" })),
  );
  const actionsCheck = (name: string, conclusion: string, actionsJobId: number) => ({
    name,
    status: "completed",
    conclusion,
    startedAtMillis: 2_500,
    actionsJobId,
  });

  it.effect("freezes the log excerpt of each failed GitHub Actions job in pull request Work Context", () =>
    Effect.gen(function* () {
      const body = bodyOf(yield* readPullRequest(checksFailedEvent));

      assert.include(
        body,
        "- test: completed, failure, no details URL\n  - Title: none\n  - Summary:\n    none\n  - Log excerpt:\n     FAIL  src/index.test.ts > adds\n    AssertionError: expected 3 to equal 4",
      );
      assert.include(
        body,
        "- typecheck: completed, failure, no details URL\n  - Title: none\n  - Summary:\n    none\n  - Log excerpt:\n    unavailable",
      );
      assert.deepStrictEqual(
        getActionsJobLogExcerpt.mock.calls.map(([, jobId]) => jobId).toSorted((left, right) => left - right),
        [801, 802],
      );
    }).pipe(
      Effect.provide(
        Layer.mock(GitHubClient, {
          authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
          listPulls: () => Effect.succeed([trustedPull]),
          listCheckRuns: () =>
            Effect.succeed([
              actionsCheck("test", "failure", 801),
              actionsCheck("typecheck", "failure", 802),
              actionsCheck("build", "success", 803),
            ]),
          getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
          listPullFiles: () => Effect.succeed([]),
          listTriggerComments: () => Effect.succeed([]),
          listReviewComments: () => Effect.succeed([]),
          listReviews: () => Effect.succeed([]),
          getActionsJobLogExcerpt,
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

  it.effect(
    "reports a failed pull request read in health and emits its review comment on the next poll though the pull did not change",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(100_000);
        const client = yield* GitHubClient;
        const emitted = yield* Ref.make<ReadonlyArray<readonly [TriggerEvent["key"], string]>>([]);
        const health = yield* Ref.make<ReadonlyArray<string | null>>([]);
        const observing = yield* githubPullRequestTriggerSourceOf(
          client,
          Effect.succeed({ ...registryState }),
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

        const pullRequest = (number: number) => ({
          _tag: "PullRequest" as const,
          workspace: workspaceId,
          number,
        });
        assert.deepStrictEqual(yield* Ref.get(emitted), [
          [pullRequest(13), "issue-13"],
          [pullRequest(12), "issue-12"],
          [pullRequest(13), "issue-13"],
        ]);
        assert.deepStrictEqual(yield* Ref.get(health), [
          "pull request #12: pull read failed (workspace github-workspace)",
          null,
        ]);
      }).pipe(
        Effect.provide(
          Layer.mock(GitHubClient, {
            authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
            listPulls: () => Effect.succeed([failedPull, healthyPull]),
            listCheckRuns: () => Effect.succeed([]),
            getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean")),
            listPullFiles: () => Effect.succeed([]),
            listTriggerComments: pullCommentsFailingOnce,
            listReviewComments: () => Effect.succeed([]),
            listReviews: () => Effect.succeed([]),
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
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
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
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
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
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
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

  it.effect("carries review bodies in pull request Work Context", () =>
    Effect.gen(function* () {
      const read = yield* readPullRequest(reviewCommentEvent);

      assert.strictEqual(
        ItemRead.$is("Current")(read) ? read.workContext.comments[0]?.body : undefined,
        "Review body",
      );
    }).pipe(Effect.provide(pullClientLayer())),
  );

  it.effect.each([
    { case: "merged", detail: { state: "closed", merged: true }, reason: "#10 is merged" },
    { case: "closed", detail: { state: "closed", merged: false }, reason: "#10 is closed" },
  ] as const)(
    "ends a $case pull request at the read before the Claim, for each Trigger kind",
    ({ detail, reason }) =>
      Effect.gen(function* () {
        const reads = yield* Effect.forEach(
          [checksFailedEvent, conflictsEvent, reviewCommentEvent],
          readPullRequest,
          {
            concurrency: 1,
          },
        );

        assert.deepStrictEqual(
          reads,
          Array.from({ length: 3 }, () => ItemRead.Ended({ reason })),
        );
      }).pipe(
        Effect.provide(
          pullClientLayer({
            getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean", detail)),
          }),
        ),
      ),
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
      const observed = yield* githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }))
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
      const source = githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState }));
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
