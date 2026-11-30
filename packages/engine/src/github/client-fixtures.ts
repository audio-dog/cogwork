import * as ConfigProvider from "effect/ConfigProvider";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";

import { layer as clientLayer, type GitHubRepoRef } from "./client";

export const repo: GitHubRepoRef = { owner: "colonylabs", name: "cogwork", tokenEnv: "GITHUB_TOKEN" };

export const jsonResponse = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

export const fetchLayer = (fetch: typeof globalThis.fetch) =>
  Layer.merge(
    clientLayer.pipe(
      Layer.provide(FetchHttpClient.layer.pipe(Layer.provide(Layer.succeed(FetchHttpClient.Fetch, fetch)))),
    ),
    ConfigProvider.layer(ConfigProvider.fromEnv({ env: { GITHUB_TOKEN: "test-token" } })),
  );
