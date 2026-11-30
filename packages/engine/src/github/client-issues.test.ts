import { assert, describe, it } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import { vi } from "vitest";

import { layer as clientLayer, GitHubClient, type GitHubRepoRef } from "./client";

const repo: GitHubRepoRef = { owner: "colonylabs", name: "cogwork", tokenEnv: "GITHUB_TOKEN" };

const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

const fetchLayer = (fetch: typeof globalThis.fetch) =>
  Layer.merge(
    clientLayer.pipe(
      Layer.provide(FetchHttpClient.layer.pipe(Layer.provide(Layer.succeed(FetchHttpClient.Fetch, fetch)))),
    ),
    ConfigProvider.layer(ConfigProvider.fromEnv({ env: { GITHUB_TOKEN: "test-token" } })),
  );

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
