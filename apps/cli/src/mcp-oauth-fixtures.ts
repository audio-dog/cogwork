import { assert } from "@effect/vitest";
import * as Effect from "effect/Effect";
import type * as HttpClient from "effect/http/HttpClient";
import type * as HttpServer from "effect/http/HttpServer";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { BrowserOpener } from "./login";
import { loopbackServer } from "./node-http";

const ClientRegistration = Schema.StructWithRest(
  Schema.Struct({ client_name: Schema.String, scope: Schema.optionalKey(Schema.String) }),
  [Schema.Record(Schema.String, Schema.Json)],
);
type ClientRegistration = typeof ClientRegistration.Type;

const decodeRegistration = Schema.decodeOption(Schema.fromJsonString(ClientRegistration));

const portOf = (server: HttpServer.HttpServer["Service"]) => {
  const { address } = server;
  if (Predicate.isTagged(address, "UnixPathAddress")) return assert.fail("Expected TCP server address");
  return address.port;
};

export const freePort = () =>
  loopbackServer({ host: "127.0.0.1", port: 0 }).pipe(Effect.map(portOf), Effect.scoped);

const send = (status: number, body: Schema.Json, headers: Record<string, string> = {}) =>
  HttpServerResponse.jsonUnsafe(body, { status, headers });

export const fakeMcpServer = Effect.fn("mcp-oauth-fixtures.fakeMcpServer")(function* (name: string) {
  const registrations: Array<ClientRegistration> = [];
  const refreshRequests: Array<URLSearchParams> = [];
  const server = yield* loopbackServer({ host: "127.0.0.1", port: 0 });
  const base = `http://127.0.0.1:${portOf(server)}`;
  const routes = new Map([
    [
      "GET /mcp",
      Effect.succeed(send(401, {}, { "www-authenticate": `Bearer resource_metadata="${base}/resource"` })),
    ],
    [
      "GET /resource",
      Effect.succeed(
        send(200, {
          resource: `${base}/mcp`,
          authorization_servers: [base],
          scopes_supported: ["mcp"],
        }),
      ),
    ],
    [
      "GET /.well-known/oauth-authorization-server",
      Effect.succeed(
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
              return send(201, { ...registration, client_id: `${name}-client` });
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
          const grant = { token_type: "Bearer", expires_in: 3600, scope: "mcp" };
          return send(
            200,
            refreshing
              ? { ...grant, access_token: `${name}-refreshed` }
              : { ...grant, access_token: `${name}-access`, refresh_token: `${name}-refresh` },
          );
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

export const approvingBrowser = (http: HttpClient.HttpClient) => {
  const request = (url: string) => http.get(url).pipe(Effect.flatMap((response) => response.text));
  return Layer.succeed(BrowserOpener, {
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
};
