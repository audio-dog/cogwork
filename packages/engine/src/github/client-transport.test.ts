import { issueTrackerErrorIsPermanent } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import { TestClock } from "effect/testing";
import { vi } from "vitest";

import type { IssueTrackerError } from "../issue-tracker";
import { GitHubClient, type GitHubClientService } from "./client";
import { hangingResponse, jsonResponse, repo, withFetchClient } from "./client-fixtures";

const controlledJsonResponse = (status: number) => {
  const body = Promise.withResolvers<ReadableStreamDefaultController<Uint8Array>>();
  const response = new Response(
    new ReadableStream<Uint8Array>({ start: (controller) => body.resolve(controller) }),
    { status, headers: { "content-type": "application/json" } },
  );
  return { body: body.promise, response };
};

const rejectedWrite = (status: number, reason: "auth" | "unavailable") => {
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, status)));
  return Effect.gen(function* () {
    const client = yield* GitHubClient;
    const error = yield* Effect.flip(client.createComment(repo, 287, "claim"));
    assert.strictEqual(error.reason, reason);
    assert.strictEqual(fetch.mock.calls.length, 1);
  }).pipe(withFetchClient(fetch));
};

const transientWrite = (
  firstStatus: number,
  write: (client: GitHubClientService) => Effect.Effect<void, IssueTrackerError>,
) => {
  const status = vi.fn<() => number>().mockReturnValueOnce(firstStatus).mockReturnValue(201);
  const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, status())));
  return Effect.gen(function* () {
    const client = yield* GitHubClient;
    const operation = yield* Effect.forkChild(write(client));
    yield* TestClock.adjust("1 second");
    yield* Fiber.join(operation);
    assert.strictEqual(fetch.mock.calls.length, 2);
  }).pipe(withFetchClient(fetch));
};

describe("GitHub client", () => {
  it.effect("retries a read after its response body reaches the attempt deadline", () => {
    const response = vi
      .fn<() => Response>()
      .mockReturnValueOnce(hangingResponse("["))
      .mockReturnValue(jsonResponse([]));
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response()));

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.listIssues(repo));
      yield* TestClock.adjust("1 minute");
      assert.strictEqual(fetch.mock.calls.length, 2);
      assert.deepStrictEqual(yield* Fiber.join(operation), []);
    }).pipe(withFetchClient(fetch));
  });

  it.effect.each([
    {
      name: "a transient label removal",
      status: 503,
      write: (client: GitHubClientService) => client.removeLabel(repo, 287, "cogwork:claimed"),
    },
    {
      name: "an idempotent write rejected with a transient HTTP status",
      status: 408,
      write: (client: GitHubClientService) => client.editComment(repo, 287, "claim"),
    },
  ])("retries $name", ({ status, write }) => transientWrite(status, write));

  it.effect.each([
    { name: "a rejected write", status: 401, reason: "auth" },
    { name: "a permanent write failure", status: 422, reason: "unavailable" },
  ] as const)("does not retry $name", ({ status, reason }) => rejectedWrite(status, reason));

  it.effect("marks a refused write permanent", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(jsonResponse({ message: "Resource not accessible by integration" }, 403)),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.createComment(repo, 287, "claim"));
      assert.strictEqual(error.reason, "unavailable");
      assert.strictEqual(error.retryable, false);
      assert.isTrue(issueTrackerErrorIsPermanent(error));
    }).pipe(withFetchClient(fetch));
  });

  it.effect("keeps a throttled write non-permanent", () => {
    const response = jsonResponse(
      { message: "You have exceeded a secondary rate limit. Please wait before retrying." },
      403,
    );
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(client.createComment(repo, 287, "claim"));
      assert.strictEqual(error.reason, "rate-limited");
      assert.isFalse(issueTrackerErrorIsPermanent(error));
    }).pipe(withFetchClient(fetch));
  });

  it.effect("uses the default cooldown for a secondary limit without retry-after", () => {
    const response = vi
      .fn<() => Response>()
      .mockReturnValueOnce(
        jsonResponse(
          { message: "You have exceeded a secondary rate limit. Please wait before retrying." },
          403,
          { "x-ratelimit-reset": "4102444800" },
        ),
      )
      .mockReturnValue(jsonResponse());
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response()));

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* Effect.flip(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("1 minute");
      yield* client.createComment(repo, 287, "claim");
      assert.strictEqual(fetch.mock.calls.length, 2);
    }).pipe(withFetchClient(fetch));
  });

  it.effect("waits for a slow secondary-limit response body", () => {
    const { body, response } = controlledJsonResponse(403);
    const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(response));

    return Effect.gen(function* () {
      const controller = yield* Effect.promise(() => body);
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("2 seconds");
      controller.enqueue(
        new TextEncoder().encode(
          '{"message":"You have exceeded a secondary rate limit. Please wait before retrying."}',
        ),
      );
      controller.close();
      const error = yield* Effect.flip(Fiber.join(operation));
      assert.strictEqual(error.reason, "rate-limited");
      assert.isFalse(issueTrackerErrorIsPermanent(error));
    }).pipe(withFetchClient(fetch));
  });

  it.effect("keeps an unreadable forbidden response non-permanent", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(hangingResponse("{", 403, { "x-accepted-github-permissions": "issues=write" })),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("3 minutes");
      const error = yield* Effect.flip(Fiber.join(operation));
      assert.isFalse(issueTrackerErrorIsPermanent(error));
      assert.strictEqual(fetch.mock.calls.length, 1);
    }).pipe(withFetchClient(fetch));
  });
});
