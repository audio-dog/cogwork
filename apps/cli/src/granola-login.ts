import { ConnectionFailure } from "@cogwork/contracts";
import { type CredentialStore, Granola } from "@cogwork/engine";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import type { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";

import { BrowserOpener, browserOpenerLayer } from "./login";
import * as McpOAuth from "./mcp-oauth-login";

export interface GranolaLoginConfig {
  readonly endpoint: string;
  readonly redirectPort: number;
}

const loginName = "Granola";

const makeLogin = (config: GranolaLoginConfig, account: string) =>
  McpOAuth.login({ ...config, clientName: "Cogwork", scopes: [], loginName }).pipe(
    Effect.map((grant) => ({
      issueTracker: "granola",
      organization: account,
      actorUserId: account,
      oauthClientId: grant.clientId,
      oauthTokenEndpoint: grant.tokenEndpoint,
      oauthResource: grant.resource,
      token: grant.token,
    })),
    Effect.mapError(
      (error) =>
        new ConnectionFailure({ operation: "login Granola", connectionId: null, message: error.message }),
    ),
    Effect.withSpan("granola.login"),
  );

export const makeTokenRefresh = (client: HttpClient.HttpClient): CredentialStore.TokenRefresh => {
  const refresh = McpOAuth.makeTokenRefresh(client, loginName);
  return (request) => refresh(request).pipe(Effect.withSpan("granola.oauth.tokenRefresh"));
};

export const tokenRefresh = Effect.map(HttpClient.HttpClient, makeTokenRefresh);

export const granolaLoginLayer = (
  config: GranolaLoginConfig = { endpoint: "https://mcp.granola.ai/mcp", redirectPort: 63_339 },
  openerLayer: Layer.Layer<BrowserOpener, never, ChildProcessSpawner> = browserOpenerLayer,
) =>
  Layer.effect(
    Granola.GranolaLogin,
    Effect.gen(function* () {
      const opener = yield* BrowserOpener;
      const random = yield* SecureRandom.SecureRandom;
      const fetchFn = yield* FetchHttpClient.Fetch;
      return {
        login: (account: string) =>
          makeLogin(config, account).pipe(
            Effect.provideService(BrowserOpener, opener),
            Effect.provideService(SecureRandom.SecureRandom, random),
            Effect.provideService(FetchHttpClient.Fetch, fetchFn),
          ),
      };
    }),
  ).pipe(Layer.provide(openerLayer));
