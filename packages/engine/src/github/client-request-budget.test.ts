import { ConnectionId } from "@cogwork/contracts";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { TestClock } from "effect/testing";

import { RequestBudget, RequestCaller } from "../request-budget";
import { sourceFailure } from "../triggers/provider-trigger-source";
import { GitHubClient } from "./client";
import { issueResponse, jsonResponse, repo, requestUrl, withFetchClient } from "./client-fixtures";

const resetSeconds = 600;

const respondingWithRemaining = (remaining: number) =>
  vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse(issueResponse(1), 200, {
        "x-ratelimit-remaining": String(remaining),
        "x-ratelimit-used": String(5000 - remaining),
        "x-ratelimit-reset": String(resetSeconds),
        "x-ratelimit-resource": "core",
      }),
    ),
  );

const readIssueAs = (caller: RequestCaller["Service"], target = repo) =>
  Effect.gen(function* () {
    const client = yield* GitHubClient;
    return yield* client.readIssue(target, 1);
  }).pipe(Effect.provideService(RequestCaller, caller));

interface ThrottledCase {
  readonly name: string;
  readonly clock: number;
  readonly headers: Record<string, string>;
  readonly retryAfterMillis: number;
}

describe("GitHub request budget", () => {
  const belowReserveFetch = respondingWithRemaining(400);

  it.effect("holds Trigger poll requests below the reserve until the reset and sends Run-critical ones", () =>
    Effect.gen(function* () {
      yield* readIssueAs("run-critical");
      const refused = yield* Effect.flip(readIssueAs("trigger-poll"));
      yield* readIssueAs("run-critical");
      const sentBeforeReset = belowReserveFetch.mock.calls.length;
      yield* TestClock.adjust(`${resetSeconds} seconds`);
      yield* readIssueAs("trigger-poll");

      assert.deepStrictEqual(
        [refused.reason, refused.retryAfterMillis, sentBeforeReset, belowReserveFetch.mock.calls.length],
        ["rate-limited", resetSeconds * 1000, 2, 3],
      );
    }).pipe(withFetchClient(belowReserveFetch)),
  );

  const loginBelowReserveFetch = respondingWithRemaining(400);

  it.effect("holds a Trigger poll's read of the connected account login below the reserve", () =>
    Effect.gen(function* () {
      yield* readIssueAs("run-critical");
      const client = yield* GitHubClient;
      const refused = yield* Effect.flip(
        client.authenticatedLogin(repo).pipe(Effect.provideService(RequestCaller, "trigger-poll")),
      );

      assert.deepStrictEqual(
        [refused.reason, loginBelowReserveFetch.mock.calls.map(([input]) => requestUrl(input).pathname)],
        ["rate-limited", ["/repos/colonylabs/cogwork/issues/1"]],
      );
    }).pipe(withFetchClient(loginBelowReserveFetch)),
  );

  const usedUpFetch = respondingWithRemaining(0);

  it.effect("sends no Run-critical request, the highest class, before the reset once nothing remains", () =>
    Effect.gen(function* () {
      yield* readIssueAs("run-critical");
      const refused = yield* Effect.flip(readIssueAs("run-critical"));
      const sentBeforeReset = usedUpFetch.mock.calls.length;
      yield* TestClock.adjust(`${resetSeconds} seconds`);
      yield* readIssueAs("run-critical");

      assert.deepStrictEqual(
        [refused.reason, refused.message.includes("1970-01-01T00:10:00.000Z"), sentBeforeReset],
        ["rate-limited", true, 1],
      );
      assert.strictEqual(usedUpFetch.mock.calls.length, 2);
    }).pipe(withFetchClient(usedUpFetch)),
  );

  const searchUsedUpFetch = vi.fn<typeof globalThis.fetch>((input) =>
    Promise.resolve(
      requestUrl(input).pathname.startsWith("/search/")
        ? jsonResponse({ message: "API rate limit exceeded" }, 403, {
            "x-ratelimit-remaining": "0",
            "x-ratelimit-used": "30",
            "x-ratelimit-reset": String(resetSeconds),
          })
        : jsonResponse(issueResponse(1)),
    ),
  );

  it.effect("keeps sending core requests when only the search limit is used up", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const searched = yield* Effect.flip(client.findIssueWithMarker(repo, "marker"));
      const refusedSearch = yield* Effect.flip(client.findIssueWithMarker(repo, "marker"));
      yield* client.readIssue(repo, 1);

      assert.deepStrictEqual(
        [searched.reason, refusedSearch.reason, searchUsedUpFetch.mock.calls.length],
        ["rate-limited", "rate-limited", 2],
      );
    }).pipe(Effect.provideService(RequestCaller, "run-critical"), withFetchClient(searchUsedUpFetch)),
  );

  const loginAfterUsedUpFetch = respondingWithRemaining(0);

  it.effect("sends no authenticated login read once nothing remains", () =>
    Effect.gen(function* () {
      yield* readIssueAs("run-critical");
      const refused = yield* Effect.flip((yield* GitHubClient).authenticatedLogin(repo));

      assert.deepStrictEqual([refused.reason, loginAfterUsedUpFetch.mock.calls.length], ["rate-limited", 1]);
    }).pipe(Effect.provideService(RequestCaller, "run-critical"), withFetchClient(loginAfterUsedUpFetch)),
  );

  const sharedTokenFetch = respondingWithRemaining(0);
  const connected = (connection: string, owner: string) => ({
    ...repo,
    owner,
    connectionId: ConnectionId.make(connection),
  });

  it.effect("shares one budget between Workspaces on one token and keeps a second token apart", () =>
    Effect.gen(function* () {
      yield* readIssueAs("run-critical", connected("github/one", "first"));
      const sameToken = yield* Effect.flip(readIssueAs("run-critical", connected("github/one", "second")));
      yield* readIssueAs("run-critical", connected("github/two", "third"));

      assert.strictEqual(sameToken.reason, "rate-limited");
      assert.strictEqual(sharedTokenFetch.mock.calls.length, 2);
    }).pipe(withFetchClient(sharedTokenFetch)),
  );

  const countedFetch = respondingWithRemaining(4000);

  it.effect("counts the sent requests of each caller class in the last hour", () =>
    Effect.gen(function* () {
      yield* readIssueAs("trigger-poll");
      yield* TestClock.adjust("61 minutes");
      yield* readIssueAs("run-critical");
      yield* readIssueAs("maintenance");
      const [status] = yield* (yield* RequestBudget).overview;

      assert.deepStrictEqual(status?.lastHour, [
        { caller: "run-critical", requests: 1 },
        { caller: "live-recheck", requests: 0 },
        { caller: "trigger-poll", requests: 0 },
        { caller: "maintenance", requests: 1 },
      ]);
    }).pipe(withFetchClient(countedFetch)),
  );

  const farResetFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse(issueResponse(1), 200, {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-used": "5000",
        "x-ratelimit-reset": String(Number.MAX_SAFE_INTEGER),
      }),
    ),
  );

  it.effect("stops requests for no more than one hour after a far reset", () =>
    Effect.gen(function* () {
      yield* readIssueAs("run-critical");
      yield* TestClock.adjust("3599999 millis");
      const refused = yield* Effect.flip(readIssueAs("run-critical"));
      assert.deepStrictEqual([refused.reason, refused.retryAfterMillis], ["rate-limited", 1]);
      yield* TestClock.adjust("1 milli");
      yield* readIssueAs("run-critical");
    }).pipe(withFetchClient(farResetFetch)),
  );

  const farRetryAfterFetch = vi.fn<typeof globalThis.fetch>(() =>
    Promise.resolve(
      jsonResponse({ message: "You have exceeded a secondary rate limit" }, 403, {
        "retry-after": String(Number.MAX_SAFE_INTEGER),
      }),
    ),
  );

  it.effect("holds the credential for no more than one hour after a far retry-after", () =>
    Effect.gen(function* () {
      const throttled = yield* Effect.flip(readIssueAs("run-critical"));
      yield* TestClock.adjust("3599999 millis");
      const refused = yield* Effect.flip(readIssueAs("run-critical"));
      const sentBeforeHour = farRetryAfterFetch.mock.calls.length;
      yield* TestClock.adjust("1 milli");
      yield* Effect.flip(readIssueAs("run-critical"));

      assert.deepStrictEqual(
        [
          throttled.retryAfterMillis,
          refused.message.includes("request budget"),
          refused.retryAfterMillis,
          sentBeforeHour,
          farRetryAfterFetch.mock.calls.length,
        ],
        [3_600_000, true, 1, 1, 2],
      );
    }).pipe(withFetchClient(farRetryAfterFetch)),
  );

  it.effect.each<ThrottledCase>([
    {
      name: "a far reset",
      clock: 0,
      headers: {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-used": "5000",
        "x-ratelimit-reset": "4102444800",
      },
      retryAfterMillis: 3_600_000,
    },
    {
      name: "a reset in the past",
      clock: 600_000,
      headers: { "x-ratelimit-remaining": "0", "x-ratelimit-used": "5000", "x-ratelimit-reset": "60" },
      retryAfterMillis: 60_000,
    },
    { name: "a huge retry-after", clock: 0, headers: { "retry-after": "1e306" }, retryAfterMillis: 60_000 },
    {
      name: "a fractional retry-after",
      clock: 0,
      headers: { "retry-after": "0.0005" },
      retryAfterMillis: 60_000,
    },
  ])("reports a whole wait of no more than one hour for $name", ({ clock, headers, retryAfterMillis }) =>
    Effect.gen(function* () {
      yield* TestClock.adjust(clock);
      const refused = yield* Effect.flip(readIssueAs("run-critical"));

      assert.deepStrictEqual(
        [refused.reason, refused.retryAfterMillis, sourceFailure("github", refused).retryAfterMillis],
        ["rate-limited", retryAfterMillis, retryAfterMillis],
      );
    }).pipe(
      withFetchClient(
        vi.fn<typeof globalThis.fetch>(() =>
          Promise.resolve(jsonResponse({ message: "API rate limit exceeded" }, 403, headers)),
        ),
      ),
    ),
  );
});
