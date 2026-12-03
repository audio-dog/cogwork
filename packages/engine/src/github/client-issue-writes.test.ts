import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import { TestClock } from "effect/testing";

import { GitHubClient } from "./client";
import { hangingResponse, issueResponse, jsonResponse, repo, withFetchClient } from "./client-fixtures";

describe("GitHub client", () => {
  const createdIssueFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(jsonResponse(issueResponse(415, ["needs-triage", "origin:selfperf"]), 201)),
  );

  it.effect("creates an issue with its body and labels", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const created = yield* client.createIssue(repo, {
        title: "Daemon event loop delay is high",
        body: "Signal: event-loop-delay",
        labels: ["needs-triage", "origin:selfperf"],
      });

      assert.strictEqual(created.number, 415);
      assert.strictEqual(created.body, "Signal: event-loop-delay");
      assert.strictEqual(createdIssueFetch.mock.calls.length, 1);
      const [input, init] = createdIssueFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.method, "POST");
      assert.strictEqual(request.url, "https://api.github.com/repos/colonylabs/cogwork/issues");
      assert.strictEqual(request.headers.get("authorization"), "Bearer test-token");
      assert.deepStrictEqual(yield* Effect.promise(() => request.json()), {
        title: "Daemon event loop delay is high",
        body: "Signal: event-loop-delay",
        labels: ["needs-triage", "origin:selfperf"],
      });
    }).pipe(withFetchClient(createdIssueFetch)),
  );

  const droppedLabelsResponse = vi
    .fn<() => Response>()
    .mockReturnValueOnce(jsonResponse(issueResponse(415), 201))
    .mockReturnValue(jsonResponse([]));
  const droppedLabelsFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(droppedLabelsResponse()));

  it.effect("applies labels that GitHub silently drops during issue creation", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* client.createIssue(repo, {
        title: "Daemon event loop delay is high",
        body: "Signal: event-loop-delay",
        labels: ["needs-triage", "origin:selfperf"],
      });

      assert.strictEqual(droppedLabelsFetch.mock.calls.length, 3);
      const requests = droppedLabelsFetch.mock.calls.map(([input, init]) => new Request(input, init));
      assert.deepStrictEqual(
        requests.map((request) => request.url),
        [
          "https://api.github.com/repos/colonylabs/cogwork/issues",
          "https://api.github.com/repos/colonylabs/cogwork/issues/415/labels",
          "https://api.github.com/repos/colonylabs/cogwork/issues/415/labels",
        ],
      );
      assert.deepStrictEqual(yield* Effect.promise(() => requests[1]?.json()), {
        labels: ["needs-triage"],
      });
      assert.deepStrictEqual(yield* Effect.promise(() => requests[2]?.json()), {
        labels: ["origin:selfperf"],
      });
    }).pipe(withFetchClient(droppedLabelsFetch)),
  );

  const failedRepairResponse = vi
    .fn<() => Response>()
    .mockReturnValueOnce(jsonResponse(issueResponse(415), 201))
    .mockReturnValue(jsonResponse({ message: "Validation failed" }, 422));
  const failedRepairFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(failedRepairResponse()));

  it.effect("marks label repair failures as possibly committed issue writes", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(
        client.createIssue(repo, {
          title: "Daemon event loop delay is high",
          body: "Signal: event-loop-delay",
          labels: ["needs-triage", "origin:selfperf"],
        }),
      );

      assert.isTrue(error.writeMayHaveCommitted);
      assert.strictEqual(failedRepairFetch.mock.calls.length, 2);
    }).pipe(withFetchClient(failedRepairFetch)),
  );

  const onAbort = vi.fn<() => void>();
  const pendingUntilAbort = (_input: RequestInfo | URL, init?: RequestInit) => {
    init?.signal?.addEventListener("abort", onAbort);
    return Promise.withResolvers<Response>().promise;
  };
  const abortedCommentFetch = vi.fn<typeof globalThis.fetch>(pendingUntilAbort);

  it.effect("reports an ambiguous coordination comment without replaying it", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("1 minute");
      assert.strictEqual(abortedCommentFetch.mock.calls.length, 1);
      const error = yield* Effect.flip(Fiber.join(operation));
      assert.strictEqual(error.reason, "unavailable");
      assert.strictEqual(onAbort.mock.calls.length, 1);
    }).pipe(withFetchClient(abortedCommentFetch)),
  );

  const pendingCommentFetch = vi.fn<typeof globalThis.fetch>(() => Promise.withResolvers<Response>().promise);

  it.effect("accepts an ambiguous performance comment without replaying it", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createPerformanceComment(repo, 287, "recurrence"));
      yield* TestClock.adjust("1 minute");
      yield* Fiber.join(operation);
      assert.strictEqual(pendingCommentFetch.mock.calls.length, 1);
    }).pipe(withFetchClient(pendingCommentFetch)),
  );

  const stalledCommentFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(hangingResponse("{", 201)),
  );

  it.effect("completes an accepted comment write without reading its response body", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(client.createComment(repo, 287, "claim"));
      yield* TestClock.adjust("1 second");
      assert.strictEqual(stalledCommentFetch.mock.calls.length, 1);
      assert.isDefined(operation.pollUnsafe());
    }).pipe(withFetchClient(stalledCommentFetch)),
  );

  const stalledIssueFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(hangingResponse("{", 201)));

  it.effect("reports an accepted issue creation whose response body stalls", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const operation = yield* Effect.forkChild(
        client.createIssue(repo, {
          title: "Daemon event loop delay is high",
          body: "Signal: event-loop-delay",
          labels: ["needs-triage", "origin:selfperf"],
        }),
      );
      yield* TestClock.adjust("1 minute");
      assert.strictEqual(stalledIssueFetch.mock.calls.length, 1);
      const error = yield* Effect.flip(Fiber.join(operation));
      assert.isTrue(error.writeMayHaveCommitted);
    }).pipe(withFetchClient(stalledIssueFetch)),
  );

  const missingLabelFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, 404)));

  it.effect("accepts removal when the issue no longer has the label", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* client.removeLabel(repo, 287, "ready-for-agent");
      assert.strictEqual(missingLabelFetch.mock.calls.length, 1);
    }).pipe(withFetchClient(missingLabelFetch)),
  );

  const unavailableIssueFetch = vi.fn<typeof globalThis.fetch>(() => Promise.resolve(jsonResponse({}, 503)));

  it.effect("does not replay a transient issue creation failure", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const error = yield* Effect.flip(
        client.createIssue(repo, {
          title: "Daemon event loop delay is high",
          body: "Signal: event-loop-delay",
          labels: ["needs-triage", "origin:selfperf"],
        }),
      );
      assert.strictEqual(error.reason, "unavailable");
      assert.strictEqual(unavailableIssueFetch.mock.calls.length, 1);
    }).pipe(withFetchClient(unavailableIssueFetch)),
  );
});
