import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "./client";
import { jsonResponse, repo, requestUrl, withFetchClient } from "./client-fixtures";

const connectedAccountFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(jsonResponse({ login: "connected-account" })),
);

const rateLimitFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(
    jsonResponse({
      resources: {
        core: { limit: 5_000, used: 800, remaining: 4_200, reset: 1_796_637_960 },
        graphql: { limit: 5_000, used: 4_999, remaining: 1, reset: 1_796_636_000 },
      },
    }),
  ),
);

const permissionPath = (login: string) => `/repos/colonylabs/cogwork/collaborators/${login}/permission`;

const permissionFetch = vi
  .fn<typeof globalThis.fetch>()
  .mockResolvedValueOnce(jsonResponse({ permission: "write" }))
  .mockResolvedValueOnce(jsonResponse({}, 404))
  .mockResolvedValueOnce(jsonResponse({ permission: "admin" }))
  .mockResolvedValueOnce(jsonResponse({ permission: "write" }));

describe("GitHub client", () => {
  it.effect("reads the authenticated account login", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.strictEqual(yield* client.authenticatedLogin(repo), "connected-account");
      const [input, init] = connectedAccountFetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.url, "https://api.github.com/user");
    }).pipe(withFetchClient(connectedAccountFetch)),
  );

  it.effect("reads the request budget that remains on the core limit, and its reset time", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.deepStrictEqual(yield* client.requestBudget(repo), {
        remaining: 4_200,
        resetAt: "2026-12-07T10:06:00.000Z",
      });
      assert.deepStrictEqual(
        rateLimitFetch.mock.calls.map(([input]) => requestUrl(input).pathname),
        ["/rate_limit"],
      );
    }).pipe(withFetchClient(rateLimitFetch)),
  );

  it.effect("reads a collaborator's permission once for some minutes, and again after a failed read", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;

      const first = yield* client.collaboratorPermission(repo, "maintainer");
      const cached = yield* client.collaboratorPermission(repo, "maintainer");
      const failed = yield* Effect.flip(client.collaboratorPermission(repo, "flaky"));
      const retried = yield* client.collaboratorPermission(repo, "flaky");
      yield* TestClock.adjust("5 minutes");
      const expired = yield* client.collaboratorPermission(repo, "maintainer");

      assert.deepStrictEqual([first, cached, retried, expired], ["write", "write", "admin", "write"]);
      assert.deepStrictEqual([failed.reason, failed.message], ["unavailable", "GitHub request failed (404)"]);
      assert.deepStrictEqual(
        permissionFetch.mock.calls.map(([input]) => requestUrl(input).pathname),
        [
          permissionPath("maintainer"),
          permissionPath("flaky"),
          permissionPath("flaky"),
          permissionPath("maintainer"),
        ],
      );
    }).pipe(withFetchClient(permissionFetch)),
  );
});
