import { assert, describe, it, vi } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "./client";
import { fetchLayer, jsonResponse, repo, requestUrl, withFetchClient } from "./client-fixtures";

const connectedAccountFetch = vi.fn<typeof globalThis.fetch>((input, init) =>
  Promise.resolve(
    jsonResponse({
      login: `${new Request(input, init).headers.get("authorization")?.split(" ").at(-1)}-account`,
    }),
  ),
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
  .mockResolvedValueOnce(jsonResponse({}, 422))
  .mockResolvedValueOnce(jsonResponse({ permission: "admin" }))
  .mockResolvedValueOnce(jsonResponse({ permission: "write" }));

const notUserFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(jsonResponse({ message: "Copilot is not a user" }, 404)),
);

const compareFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(jsonResponse({ status: "diverged" })),
);

describe("GitHub client", () => {
  const tokenEnv = { GITHUB_TOKEN: "test-token" };

  it.effect("compares a head with a commit once, and again for a new head", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      yield* Effect.forEach(
        ["head", "head", "pushed"],
        (headSha) => client.containsCommit(repo, headSha, "base-tip"),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        compareFetch.mock.calls.map(([input]) => requestUrl(input).pathname),
        [
          "/repos/colonylabs/cogwork/compare/base-tip...head",
          "/repos/colonylabs/cogwork/compare/base-tip...pushed",
        ],
      );
    }).pipe(withFetchClient(compareFetch)),
  );

  it.effect("reads the authenticated account login once for each token", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const first = yield* client.authenticatedLogin(repo);
      yield* TestClock.adjust("1 day");
      const later = yield* client.authenticatedLogin({ ...repo, name: "other-repository" });
      tokenEnv.GITHUB_TOKEN = "switched-token";
      const switched = yield* client.authenticatedLogin(repo);

      assert.deepStrictEqual(
        [first, later, switched],
        ["test-token-account", "test-token-account", "switched-token-account"],
      );
      assert.strictEqual(connectedAccountFetch.mock.calls.length, 2);
    }).pipe(
      Effect.provide(
        Layer.merge(
          fetchLayer(connectedAccountFetch),
          ConfigProvider.layer(ConfigProvider.fromEnv({ env: tokenEnv })),
        ),
      ),
    ),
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
      assert.deepStrictEqual([failed.reason, failed.message], ["unavailable", "GitHub request failed (422)"]);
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

  it.effect("gives no permission to an actor that is not a user", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;

      assert.strictEqual(yield* client.collaboratorPermission(repo, "Copilot"), "none");
    }).pipe(withFetchClient(notUserFetch)),
  );
});
