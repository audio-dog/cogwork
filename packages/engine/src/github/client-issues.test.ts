import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { vi } from "vitest";

import { GitHubClient } from "./client";
import { fetchLayer, jsonResponse, repo } from "./client-fixtures";

describe("GitHub issue reads", () => {
  it.effect("reads the numbers of an issue's open blockers", () => {
    const fetch = vi.fn<typeof globalThis.fetch>(() =>
      Promise.resolve(
        jsonResponse([
          { number: 1050, state: "open" },
          { number: 1049, state: "closed" },
        ]),
      ),
    );

    return Effect.gen(function* () {
      const client = yield* GitHubClient;
      const numbers = yield* client.listOpenBlockerNumbers(repo, 287);

      assert.deepStrictEqual(numbers, [1050]);
      const [input, init] = fetch.mock.calls[0] ?? [];
      assert.isDefined(input);
      assert.strictEqual(
        new URL(new Request(input, init).url).pathname,
        "/repos/colonylabs/cogwork/issues/287/dependencies/blocked_by",
      );
    }).pipe(Effect.provide(fetchLayer(fetch)));
  });
});
