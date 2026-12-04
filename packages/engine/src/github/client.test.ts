import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "./client";
import { jsonResponse, repo, requestUrl, withFetchClient } from "./client-fixtures";

const connectedAccountFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(jsonResponse({ login: "connected-account" })),
);

const permissionPath = (login: string) => `/repos/colonylabs/cogwork/collaborators/${login}/permission`;

const readsOf = (path: string): number =>
  permissionFetch.mock.calls.filter(([input]) => requestUrl(input).pathname === path).length;

const isFlaky = (path: string) => path === permissionPath("flaky");

const permissionResponse = (path: string) =>
  isFlaky(path) && readsOf(path) === 1
    ? jsonResponse({}, 404)
    : jsonResponse({ permission: isFlaky(path) ? "admin" : "write" });

const permissionFetch = vi.fn<typeof globalThis.fetch>((input) =>
  Promise.resolve(permissionResponse(requestUrl(input).pathname)),
);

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
      assert.strictEqual(failed.message, "GitHub request failed (404)");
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
