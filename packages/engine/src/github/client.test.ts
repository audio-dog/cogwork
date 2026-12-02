import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { GitHubClient } from "./client";
import { jsonResponse, repo, withFetchClient } from "./client-fixtures";

const connectedAccountFetch = vi.fn<typeof globalThis.fetch>(() =>
  Promise.resolve(jsonResponse({ login: "connected-account" })),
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
});
