import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";

import { layer as clientLayer, type GitHubRepoRef } from "./client";

export const repo: GitHubRepoRef = {
  owner: "colonylabs",
  name: "cogwork",
  tokenEnv: "GITHUB_TOKEN",
};

export const jsonResponse = (body: unknown = {}, status = 200, headers?: HeadersInit) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });

export const issueResponse = (number: number, labels: ReadonlyArray<string> = []) => ({
  node_id: `I_issue_${number}`,
  number,
  title: "Daemon event loop delay is high",
  html_url: `https://github.com/colonylabs/cogwork/issues/${number}`,
  labels,
  assignees: [],
  body: "Signal: event-loop-delay",
  state: "open",
  created_at: "2026-09-09T12:00:00Z",
});

export const hangingResponse = (prefix: string, status = 200, headers?: HeadersInit) =>
  new Response(
    new ReadableStream<Uint8Array>({
      start: (controller) => controller.enqueue(new TextEncoder().encode(prefix)),
    }),
    { status, headers },
  );

export const configLayer = ConfigProvider.layer(
  ConfigProvider.fromEnv({ env: { GITHUB_TOKEN: "test-token" } }),
);

export const fetchLayer = (fetch: typeof globalThis.fetch) =>
  Layer.merge(
    clientLayer.pipe(
      Layer.provide(FetchHttpClient.layer.pipe(Layer.provide(Layer.succeed(FetchHttpClient.Fetch, fetch)))),
    ),
    configLayer,
  );

export const withFetchClient =
  (fetch: typeof globalThis.fetch) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.provide(effect, fetchLayer(fetch));
