import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { vi } from "vitest";

import { GitHubClient } from "./client";
import { jsonResponse, repo, withFetchClient } from "./client-fixtures";

describe("GitHub client", () => {
  it.effect("reads the authenticated account login", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(jsonResponse({ login: "connected-account" })),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      assert.strictEqual(yield* client.authenticatedLogin(repo), "connected-account");
      const [input, init] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      const request = new Request(input, init);
      assert.strictEqual(request.url, "https://api.github.com/user");
    }).pipe(withFetchClient(fetch));
  });
});
