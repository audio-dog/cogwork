import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Result from "effect/Result";
import { TestClock } from "effect/testing";
import { vi } from "vitest";

import { GitHubClient } from "./client";
import { jsonResponse, repo, withFetchClient } from "./client-fixtures";

describe("GitHub client", () => {
  it.effect("continues review-comment pagination past empty bodies and deleted accounts", () => {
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
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      comment(index + 1, index === 0 ? null : `comment ${index + 1}`, index === 1 ? null : maintainer),
    );
    const fetch = vi.fn<typeof globalThis.fetch>((input) => {
      const url = input instanceof Request ? input.url : String(input);
      const page = new URL(url).searchParams.get("page");
      return Promise.resolve(jsonResponse(page === "1" ? firstPage : [comment(101, "last")]));
    });

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const comments = yield* client.listReviewComments(repo, 850);

      assert.strictEqual(comments.length, 99);
      assert.notInclude(
        comments.map(({ id }) => id),
        2,
      );
      assert.strictEqual(comments.at(-1)?.id, 101);
      assert.deepStrictEqual(
        fetch.mock.calls.map(([input]) =>
          new URL(input instanceof Request ? input.url : String(input)).searchParams.get("page"),
        ),
        ["1", "2"],
      );
    }).pipe(withFetchClient(fetch));
  });

  it.effect("continues review pagination past deleted accounts", () => {
    const review = (id: number, user: { readonly login: string; readonly type: string } | null) => ({
      id,
      state: "COMMENTED",
      user,
      body: `review ${id}`,
      author_association: "MEMBER",
      submitted_at: "2026-09-09T12:00:00Z",
    });
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      review(index + 1, index === 0 ? null : { login: "maintainer", type: "User" }),
    );
    const fetch = vi.fn<typeof globalThis.fetch>((input) => {
      const url = input instanceof Request ? input.url : String(input);
      const page = new URL(url).searchParams.get("page");
      return Promise.resolve(
        jsonResponse(page === "1" ? firstPage : [review(101, { login: "maintainer", type: "User" })]),
      );
    });

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const reviews = yield* client.listReviews(repo, 850);

      assert.strictEqual(reviews.length, 100);
      assert.strictEqual(reviews[0]?.id, 2);
      assert.strictEqual(reviews.at(-1)?.id, 101);
    }).pipe(withFetchClient(fetch));
  });

  it.effect("creates a pending review by omitting event", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({ id: 91 }, 200)));

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* client.createReview(repo, 480, {
        commitId: "reviewed-sha",
        body: "Review draft",
        comments: [{ path: "src/index.ts", line: 12, body: "Please rename this." }],
        event: null,
      });

      const [input, init] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.method, "POST");
      assert.strictEqual(request.url, "https://api.github.com/repos/colonylabs/cogwork/pulls/480/reviews");
      assert.deepStrictEqual(yield* Effect.promise(() => request.json()), {
        commit_id: "reviewed-sha",
        body: "Review draft",
        comments: [{ path: "src/index.ts", line: 12, side: "RIGHT", body: "Please rename this." }],
      });
    }).pipe(withFetchClient(fetch));
  });

  it.effect("does not retry a review when the response is lost", () => {
    const status = vi.fn<() => number>().mockReturnValueOnce(500).mockReturnValue(201);
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, status())));

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(
        Effect.result(
          client.createReview(repo, 480, {
            commitId: "reviewed-sha",
            body: "Review body",
            comments: [],
            event: "COMMENT",
          }),
        ),
      );
      yield* TestClock.adjust("1 second");
      const result = yield* Fiber.join(operation);

      assert.isTrue(Result.isFailure(result));
      assert.strictEqual(fetch.mock.calls.length, 1);
    }).pipe(withFetchClient(fetch));
  });
});
