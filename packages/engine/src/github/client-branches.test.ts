import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { GitHubClient } from "./client";
import { fetchLayer, jsonResponse, repo } from "./client-fixtures";

const conditionalRead = (request: Request) => [request.url, request.headers.get("if-none-match")];

describe("GitHub branch reads", () => {
  const fetch = vi.fn<typeof globalThis.fetch>((input, init) =>
    Promise.resolve(
      new Request(input, init).headers.get("if-none-match") === '"tip-1"'
        ? new Response(null, { status: 304 })
        : jsonResponse({ ref: "refs/heads/release/2.0", object: { sha: "tip-1" } }, 200, { etag: '"tip-1"' }),
    ),
  );

  it.effect("reads the tip of a branch again with a conditional request", () =>
    Effect.gen(function* () {
      const client = yield* GitHubClient;
      const tips = [
        yield* client.branchTip(repo, "release/2.0"),
        yield* client.branchTip(repo, "release/2.0"),
      ];

      assert.deepStrictEqual(
        [tips, fetch.mock.calls.map(([input, init]) => conditionalRead(new Request(input, init)))],
        [
          ["tip-1", "tip-1"],
          [
            ["https://api.github.com/repos/colonylabs/cogwork/git/ref/heads/release/2.0", null],
            ["https://api.github.com/repos/colonylabs/cogwork/git/ref/heads/release/2.0", '"tip-1"'],
          ],
        ],
      );
    }).pipe(Effect.provide(fetchLayer(fetch))),
  );
});
