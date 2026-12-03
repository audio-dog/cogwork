import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Result from "effect/Result";
import { TestClock } from "effect/testing";

import { GitHubClient } from "./client";
import { jsonResponse, pageOf, repo, withFetchClient } from "./client-fixtures";

describe("GitHub client", () => {
  const maintainer = { login: "maintainer", type: "User" };
  const comment = (id: number, body: string | null, user: typeof maintainer | null = maintainer) => ({
    id,
    body,
    created_at: "2026-09-09T12:00:00Z",
    author_association: "MEMBER",
    user,
    in_reply_to_id: null,
    subject_type: "line",
  });
  const firstCommentPage = Array.from({ length: 100 }, (_, index) =>
    comment(index + 1, index === 0 ? null : `comment ${index + 1}`, index === 1 ? null : maintainer),
  );
  const reviewCommentPagesFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(jsonResponse(pageOf(input) === "1" ? firstCommentPage : [comment(101, "last")])),
  );

  it.effect("continues review-comment pagination past empty bodies and deleted accounts", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const comments = yield* client.listReviewComments(repo, 850);

      assert.strictEqual(comments.length, 99);
      assert.notInclude(
        comments.map(({ id }) => id),
        2,
      );
      assert.strictEqual(comments.at(-1)?.id, 101);
      assert.deepStrictEqual(
        reviewCommentPagesFetch.mock.calls.map(([input]) => pageOf(input)),
        ["1", "2"],
      );
    }).pipe(withFetchClient(reviewCommentPagesFetch)),
  );

  const review = (id: number, user: { readonly login: string; readonly type: string } | null) => ({
    id,
    state: "COMMENTED",
    user,
    body: `review ${id}`,
    author_association: "MEMBER",
    submitted_at: "2026-09-09T12:00:00Z",
  });
  const firstReviewPage = Array.from({ length: 100 }, (_, index) =>
    review(index + 1, index === 0 ? null : { login: "maintainer", type: "User" }),
  );
  const reviewPagesFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(
      jsonResponse(
        pageOf(input) === "1" ? firstReviewPage : [review(101, { login: "maintainer", type: "User" })],
      ),
    ),
  );

  it.effect("continues review pagination past deleted accounts", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const reviews = yield* client.listReviews(repo, 850);

      assert.strictEqual(reviews.length, 100);
      assert.strictEqual(reviews[0]?.id, 2);
      assert.strictEqual(reviews.at(-1)?.id, 101);
    }).pipe(withFetchClient(reviewPagesFetch)),
  );

  const pendingReviewFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse({ id: 91 }, 200)),
  );

  it.effect("creates a pending review by omitting event", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* client.createReview(repo, 480, {
        commitId: "reviewed-sha",
        body: "Review draft",
        comments: [{ path: "src/index.ts", line: 12, body: "Please rename this." }],
        event: null,
      });

      const [input, init] = pendingReviewFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.method, "POST");
      assert.strictEqual(request.url, "https://api.github.com/repos/colonylabs/cogwork/pulls/480/reviews");
      assert.deepStrictEqual(yield* Effect.promise(() => request.json()), {
        commit_id: "reviewed-sha",
        body: "Review draft",
        comments: [{ path: "src/index.ts", line: 12, side: "RIGHT", body: "Please rename this." }],
      });
    }).pipe(withFetchClient(pendingReviewFetch)),
  );

  const lostReviewStatus = vi.fn<() => number>().mockReturnValueOnce(500).mockReturnValue(201);
  const lostReviewFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse({}, lostReviewStatus())),
  );

  it.effect("does not retry a review when the response is lost", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* client
        .createReview(repo, 480, {
          commitId: "reviewed-sha",
          body: "Review body",
          comments: [],
          event: "COMMENT",
        })
        .pipe(Effect.result, Effect.forkChild);
      yield* TestClock.adjust("1 second");
      const result = yield* Fiber.join(operation);

      assert.isTrue(Result.isFailure(result));
      assert.strictEqual(lostReviewFetch.mock.calls.length, 1);
    }).pipe(withFetchClient(lostReviewFetch)),
  );
});
