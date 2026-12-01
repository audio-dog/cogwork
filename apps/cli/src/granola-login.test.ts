import { Granola } from "@cogwork/engine";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import type * as HttpServer from "effect/http/HttpServer";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { type GranolaLoginConfig, granolaLoginLayer, makeTokenRefresh } from "./granola-login";
import { BrowserOpener } from "./login";
import { loopbackServer } from "./node-http";

const decodeRegistration = Schema.decodeOption(
  Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown)),
);

const portOf = (server: HttpServer.HttpServer["Service"]) => {
  const { address } = server;
  if (address._tag === "UnixPathAddress") return assert.fail("Expected TCP server address");
  return address.port;
};

const freePort = () => loopbackServer({ host: "127.0.0.1", port: 0 }).pipe(Effect.map(portOf), Effect.scoped);

const send = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  HttpServerResponse.jsonUnsafe(body, { status, headers });

const fakeGranola = Effect.fn("granola-login.test.fakeGranola")(function* () {
  const registrations: Array<unknown> = [];
  const refreshRequests: Array<URLSearchParams> = [];
  const server = yield* loopbackServer({ host: "127.0.0.1", port: 0 });
  const base = `http://127.0.0.1:${portOf(server)}`;
  const routes = new Map([
    [
      "GET /mcp",
      Effect.sync(() => send(401, {}, { "www-authenticate": `Bearer resource_metadata="${base}/resource"` })),
    ],
    [
      "GET /resource",
      Effect.sync(() =>
        send(200, {
          resource: `${base}/mcp`,
          authorization_servers: [base],
          scopes_supported: ["mcp"],
        }),
      ),
    ],
    [
      "GET /.well-known/oauth-authorization-server",
      Effect.sync(() =>
        send(200, {
          issuer: base,
          authorization_endpoint: `${base}/authorize`,
          token_endpoint: `${base}/token`,
          registration_endpoint: `${base}/register`,
          response_types_supported: ["code"],
          grant_types_supported: ["authorization_code", "refresh_token"],
          code_challenge_methods_supported: ["S256"],
          token_endpoint_auth_methods_supported: ["none"],
        }),
      ),
    ],
    [
      "POST /register",
      HttpServerRequest.HttpServerRequest.pipe(
        Effect.flatMap((request) => request.text),
        Effect.map((body) =>
          Option.match(decodeRegistration(body), {
            onNone: () => send(400, { error: "invalid_client_metadata" }),
            onSome: (registration) => {
              registrations.push(registration);
              return send(201, { ...registration, client_id: "granola-client" });
            },
          }),
        ),
      ),
    ],
    [
      "POST /token",
      HttpServerRequest.HttpServerRequest.pipe(
        Effect.flatMap((request) => request.text),
        Effect.map((body) => {
          const params = new URLSearchParams(body);
          const refreshing = params.get("grant_type") === "refresh_token";
          if (refreshing) refreshRequests.push(params);
          return send(200, {
            access_token: refreshing ? "granola-refreshed" : "granola-access",
            refresh_token: refreshing ? undefined : "granola-refresh",
            token_type: "Bearer",
            expires_in: 3600,
            scope: "mcp",
          });
        }),
      ),
    ],
  ]);
  yield* server.serve(
    HttpServerRequest.HttpServerRequest.pipe(
      Effect.flatMap(
        (request) => routes.get(`${request.method} ${request.url}`) ?? Effect.succeed(send(404, {})),
      ),
    ),
  );
  return { endpoint: `${base}/mcp`, registrations, refreshRequests };
});

describe("Granola browser login", () => {
  it.live("registers dynamically, catches the loopback callback, and returns tokens", () =>
    Effect.gen(function* () {
      const granola = yield* fakeGranola();
      const { registrations, refreshRequests } = granola;
      const callbackPort = yield* freePort();
      const config: GranolaLoginConfig = { endpoint: granola.endpoint, redirectPort: callbackPort };
      const http = yield* HttpClient.HttpClient;
      const request = (url: string) => http.get(url).pipe(Effect.flatMap((response) => response.text));
      const browser = Layer.succeed(BrowserOpener, {
        open: (url: string) =>
          Effect.suspend(() => {
            const authorize = new URL(url);
            const redirect = authorize.searchParams.get("redirect_uri") ?? "";
            const state = authorize.searchParams.get("state") ?? "";
            return request(`${redirect}?error=access_denied&state=wrong-state`).pipe(
              Effect.andThen(request(`${redirect}?code=stub-code&state=${encodeURIComponent(state)}`)),
              Effect.orDie,
            );
          }),
      });

      const loginContext = yield* Layer.build(granolaLoginLayer(config, browser));
      const login = Context.get(loginContext, Granola.GranolaLogin);
      const credential = yield* login.login("person@example.com");

      assert.strictEqual(registrations.length, 1);
      assert.strictEqual(credential.oauthClientId, "granola-client");
      assert.strictEqual(credential.oauthTokenEndpoint, `${config.endpoint.replace("/mcp", "/token")}`);
      assert.strictEqual(credential.organization, "person@example.com");
      assert.strictEqual(Redacted.value(credential.token.accessToken), "granola-access");
      if (!credential.token.refreshToken) assert.fail("Expected refresh token");
      assert.strictEqual(Redacted.value(credential.token.refreshToken), "granola-refresh");
      const refreshed = yield* makeTokenRefresh(http)({
        account: "granola/person@example.com",
        issueTracker: "granola",
        clientId: credential.oauthClientId ?? "",
        tokenEndpoint: credential.oauthTokenEndpoint,
        resource: credential.oauthResource,
        refreshToken: credential.token.refreshToken,
      });

      assert.strictEqual(Redacted.value(refreshed.accessToken), "granola-refreshed");
      assert.strictEqual(refreshRequests[0]?.get("client_id"), "granola-client");
      assert.strictEqual(refreshRequests[0]?.get("resource"), `${baseOf(config.endpoint)}/mcp`);
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(FetchHttpClient.layer, NodeServices.layer, NodeCrypto.layerSecureRandom)),
    ),
  );
});

const baseOf = (url: string) => new URL(url).origin;
