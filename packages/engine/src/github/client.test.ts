import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { GitHubClient } from "./client";
import { jsonResponse, repo, requestUrl, withFetchClient } from "./client-fixtures";

const connectedAccountFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(jsonResponse({ login: "connected-account" })),
);

const permissionPath = (login: string) => `/repos/colonylabs/cogwork/collaborators/${login}/permission`;

const permissionFetch = vi
  .fn<typeof globalThis.fetch>()
  .mockResolvedValueOnce(jsonResponse({ permission: "write" }))
  .mockResolvedValueOnce(jsonResponse({}, 404))
  .mockResolvedValueOnce(jsonResponse({ permission: "admin" }))
  .mockResolvedValueOnce(jsonResponse({ permission: "write" }));

describe("GitHub client", () => {
  it.effect("reads the authenticated account login once for each credential", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const first = yield* client.authenticatedLogin(repo);
      yield* TestClock.adjust("1 day");
      const later = yield* client.authenticatedLogin({ ...repo, name: "other-repository" });

      assert.deepStrictEqual([first, later], ["connected-account", "connected-account"]);
      assert.deepStrictEqual(
        connectedAccountFetch.mock.calls.map(([input, init]) => new Request(input, init).url),
        ["https://api.github.com/user"],
      );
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
