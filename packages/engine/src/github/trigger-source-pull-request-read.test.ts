import { Cause, IssueTrackerError, WorkflowCatalogKey, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { combineTriggerSources, ItemRead, type TriggerEvent } from "../triggers/trigger-source";
import { GitHubClient, type GitHubClientService } from "./client";
import { githubPullRequestTriggerSourceOf } from "./pull-request-trigger-source";
import {
  collaboratorPermission,
  githubTrackerInstance,
  pullClientLayer,
  pullDetail,
  registryState,
  subscription,
  trustedPull,
  workspaceId,
} from "./trigger-source-fixtures";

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
  const [github] = combineTriggerSources([
    githubTrackerInstance(client, Effect.succeed({ ...registryState })),
    githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState })),
  ]);
  const read = github?.readItem?.(event, subscription(event.entry, "trigger"));
  return yield* read ?? Effect.die("the GitHub source has no read of one item");
});

const bodyOf = (read: ItemRead) => (ItemRead.$is("Current")(read) ? read.workContext.body : "");

describe("GitHub pull request read of one item", () => {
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

  it.effect("reads a pull request whose changed files read fails, with its changed files unavailable", () =>
    Effect.gen(function* () {
      assert.include(bodyOf(yield* readPullRequest(checksFailedEvent)), "## Changed files\nunavailable");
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
          collaboratorPermission,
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

  const testRun = (actionsJobId: number, status: string, conclusion: string | null) => ({
    name: "test",
    status,
    conclusion,
    startedAtMillis: actionsJobId,
    actionsJobId,
  });

  it.effect("leaves a superseded check run out of pull request Work Context", () =>
    Effect.gen(function* () {
      const body = bodyOf(yield* readPullRequest(checksFailedEvent));

      assert.include(body, "- test: completed, success");
      assert.notInclude(body, "cancelled");
    }).pipe(
      Effect.provide(
        pullClientLayer({
          listCheckRuns: () =>
            Effect.succeed([testRun(802, "completed", "success"), testRun(801, "completed", "cancelled")]),
        }),
      ),
    ),
  );

  const stillHolds = Effect.fn("GitHubPullRequestTest.stillHolds")(function* (event: TriggerEvent) {
    const client = yield* GitHubClient;
    const [github] = combineTriggerSources([
      githubTrackerInstance(client, Effect.succeed({ ...registryState })),
      githubPullRequestTriggerSourceOf(client, Effect.succeed({ ...registryState })),
    ]);
    const read = github?.stillHolds?.(event, subscription(event.entry, "trigger"));
    return yield* read ?? Effect.die("the GitHub source cannot tell if a condition still holds");
  });

  const failedJob = pullRequestEventOf(
    "github.pull-request-checks-failed",
    "checks:head-sha:test:failure:801",
  );

  const failedJobRun = testRun(801, "completed", "failure");

  it.effect.each([
    {
      case: "the same job is still failed",
      checks: [failedJobRun],
      detail: {},
      tip: "head-sha",
      holds: true,
    },
    {
      case: "the job runs again",
      checks: [testRun(802, "in_progress", null)],
      detail: {},
      tip: "head-sha",
      holds: false,
    },
    {
      case: "the job failed again",
      checks: [testRun(802, "completed", "failure")],
      detail: {},
      tip: "head-sha",
      holds: false,
    },
    {
      case: "GitHub has not moved the head to the pushed commit yet",
      checks: [failedJobRun],
      detail: {},
      tip: "pushed-sha",
      holds: false,
    },
    {
      case: "the head is in a fork, whose branch is not in this repository",
      checks: [failedJobRun],
      detail: { headRepository: "maintainer/fork" },
      tip: "other-sha",
      holds: true,
    },
    {
      case: "the pull request merged",
      checks: [failedJobRun],
      detail: { state: "closed", merged: true } as const,
      tip: "head-sha",
      holds: false,
    },
  ])("says whether the failure that started a Run still holds when $case", ({ checks, detail, tip, holds }) =>
    Effect.gen(function* () {
      assert.strictEqual(yield* stillHolds(failedJob), holds);
    }).pipe(
      Effect.provide(
        pullClientLayer({
          branchTip: () => Effect.succeed(`${tip}`),
          listCheckRuns: () => Effect.succeed([...checks]),
          getPull: (_target, number) => Effect.succeed(pullDetail(number, "clean", detail)),
        }),
      ),
    ),
  );

  it.effect("says that a conflict still holds while head and base stay the same", () =>
    Effect.gen(function* () {
      assert.isTrue(yield* stillHolds(conflictsEvent));
    }).pipe(Effect.provide(pullClientLayer({ branchTip: () => Effect.succeed("head-sha") }))),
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

  const approval = (authorLogin: string, authorAssociation: string) => ({
    id: 89,
    authorLogin,
    authorAssociation,
    authorType: "User",
    state: "APPROVED",
    body: "",
    submittedAtMillis: 2_900,
  });

  it.effect.each([
    { case: "a triage collaborator", review: approval("triager", "COLLABORATOR"), state: "none" },
    { case: "a write-access member", review: approval("maintainer", "MEMBER"), state: "approved" },
  ])("counts an approval from $case in the review state of pull request Work Context", ({ review, state }) =>
    Effect.gen(function* () {
      const body = bodyOf(yield* readPullRequest(checksFailedEvent));

      assert.include(body, `## Review state\n${state}\n`);
    }).pipe(Effect.provide(pullClientLayer({ listReviews: () => Effect.succeed([review]) }))),
  );

  it.effect.each([
    { case: "merged", detail: { state: "closed", merged: true }, reason: "#10 is merged" },
    { case: "closed", detail: { state: "closed", merged: false }, reason: "#10 is closed" },
    {
      case: "untrusted",
      detail: { authorLogin: "outsider", authorAssociation: "NONE" },
      reason: "#10 is not from a trusted author",
    },
    {
      case: "read-access member's",
      detail: { authorLogin: "org-reader", authorAssociation: "MEMBER" },
      reason: "#10 is not from a trusted author",
    },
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
});
