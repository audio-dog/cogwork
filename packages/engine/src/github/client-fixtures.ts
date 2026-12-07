import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import type * as Schema from "effect/Schema";

import * as RequestBudget from "../request-budget";
import { runCriticalCaller } from "../testing/request-caller";
import { layer as clientLayer, type GitHubRepoRef } from "./client";

export const repo: GitHubRepoRef = {
  owner: "colonylabs",
  name: "cogwork",
  tokenEnv: "GITHUB_TOKEN",
};

export const jsonResponse = (body: Schema.Json = {}, status = 200, headers?: HeadersInit) =>
  Response.json(body, { status, headers });

export const issueResponse = (
  number: number,
  labels: ReadonlyArray<string> = [],
  body = "Signal: event-loop-delay",
) => ({
  node_id: `I_issue_${number}`,
  number,
  title: "Daemon event loop delay is high",
  html_url: `https://github.com/colonylabs/cogwork/issues/${number}`,
  labels,
  assignees: [],
  body,
  state: "open",
  created_at: "2026-09-09T12:00:00Z",
});

export const requestUrl = (input: RequestInfo | URL) =>
  new URL(input instanceof Request ? input.url : String(input));

export const pageOf = (input: RequestInfo | URL) => requestUrl(input).searchParams.get("page");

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

const fetchHttpClientLayer = (fetch: typeof globalThis.fetch) =>
  Layer.provide(FetchHttpClient.layer, Layer.succeed(FetchHttpClient.Fetch, fetch));

export const fetchLayer = (fetch: typeof globalThis.fetch) =>
  Layer.mergeAll(
    clientLayer.pipe(Layer.provide(fetchHttpClientLayer(fetch)), Layer.provideMerge(RequestBudget.layer)),
    configLayer,
    runCriticalCaller,
  );

export const withFetchClient =
  (fetch: typeof globalThis.fetch) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.provide(effect, fetchLayer(fetch));
