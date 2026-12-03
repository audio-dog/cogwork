import { ConnectionFailure, TrimmedNonEmptyString } from "@cogwork/contracts";
import { type CredentialStore, MagicPatterns } from "@cogwork/engine";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import { BrowserOpener, browserOpenerLayer } from "./login";
import * as McpOAuth from "./mcp-oauth-login";

const endpoint = "https://mcp.magicpatterns.com/mcp";
const issuer = "https://oauth.magicpatterns.com";
const redirectPort = 63_341;
const loginName = "Magic Patterns";
const scopes = ["openid", "email", "offline_access"];

const failure = (message: string) =>
  new ConnectionFailure({ operation: "login Magic Patterns", connectionId: null, message });

const IdTokenClaims = Schema.StringFromBase64Url.pipe(
  Schema.decodeTo(
    Schema.fromJsonString(
      Schema.Struct({
        iss: Schema.Literal(issuer),
        sub: TrimmedNonEmptyString,
        email: TrimmedNonEmptyString,
      }),
    ),
  ),
);

const decodeIdTokenClaims = Schema.decodeUnknownEffect(IdTokenClaims);

export const magicPatternsCredential = (grant: McpOAuth.Grant) =>
  decodeIdTokenClaims(grant.idToken?.split(".")[1]).pipe(
    Effect.mapError(() => failure("Magic Patterns did not report the connected user")),
    Effect.map((claims): CredentialStore.StoredCredential => ({
      issueTracker: "magic-patterns",
      organization: claims.email,
      actorUserId: claims.sub,
      oauthClientId: grant.clientId,
      oauthTokenEndpoint: grant.tokenEndpoint,
      oauthResource: grant.resource,
      token: grant.token,
    })),
  );

const tracedTokenRefresh = (client: HttpClient.HttpClient): CredentialStore.TokenRefresh => {
  const refresh = McpOAuth.makeTokenRefresh(client, loginName);
  return (request) => refresh(request).pipe(Effect.withSpan("magicPatterns.oauth.tokenRefresh"));
};

export const tokenRefresh = Effect.map(HttpClient.HttpClient, tracedTokenRefresh);

export const magicPatternsLoginLayer = Layer.effect(
  MagicPatterns.MagicPatternsLogin,
  Effect.gen(function* () {
    const opener = yield* BrowserOpener;
    const random = yield* SecureRandom.SecureRandom;
    const fetchFn = yield* FetchHttpClient.Fetch;
    return {
      login: McpOAuth.login({ endpoint, redirectPort, clientName: "Cogwork", scopes, loginName }).pipe(
        Effect.mapError((error) => failure(error.message)),
        Effect.flatMap(magicPatternsCredential),
        Effect.withSpan("magicPatterns.login"),
        Effect.provideService(BrowserOpener, opener),
        Effect.provideService(SecureRandom.SecureRandom, random),
        Effect.provideService(FetchHttpClient.Fetch, fetchFn),
      ),
    };
  }),
).pipe(Layer.provide(browserOpenerLayer));
