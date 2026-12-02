import { CredentialStore } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Base64Url from "effect/encoding/Base64Url";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import { layer as credentialsLayer, makeFileStore } from "./credentials";
import { onDisk } from "./credentials-fixtures";
import { magicPatternsCredential } from "./magic-patterns-login";

const endpoint = "https://mcp.magicpatterns.com/mcp";
const tokenEndpoint = "https://oauth.magicpatterns.com/oauth2/token";
const email = "person@example.com";

const issuer = "https://oauth.magicpatterns.com";

const idToken = (claims: string) => `header.${Base64Url.encode(claims)}.signature`;

const token = (accessToken: string, expiresAtMillis: number): CredentialStore.StoredToken => ({
  accessToken: Redacted.make(accessToken),
  refreshToken: Redacted.make("mp-refresh"),
  expiresAtMillis,
  scopes: ["openid", "email", "offline_access"],
});

const grant = (idTokenValue: string | undefined) => ({
  clientId: "mp-client",
  tokenEndpoint,
  resource: endpoint,
  token: token("mp-access", Number.MAX_SAFE_INTEGER),
  idToken: idTokenValue,
});

describe("Magic Patterns browser login", () => {
  it.effect("connects as the user the ID token names and keeps the registered client", () =>
    Effect.gen(function* () {
      const credential = yield* magicPatternsCredential(
        grant(idToken(`{"iss":"${issuer}","sub":"user_stub","email":"${email}"}`)),
      );

      assert.deepStrictEqual(
        [credential.issueTracker, credential.organization, credential.actorUserId, credential.oauthClientId],
        ["magic-patterns", email, "user_stub", "mp-client"],
      );
    }),
  );

  it.effect.each([
    ["no ID token", undefined],
    [
      "an ID token from another issuer",
      idToken(`{"iss":"https://evil.example","sub":"user_stub","email":"${email}"}`),
    ],
    ["an ID token without an email", idToken(`{"iss":"${issuer}","sub":"user_stub"}`)],
  ] as const)("refuses a grant with %s", ([, idTokenValue]) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(magicPatternsCredential(grant(idTokenValue)));

      assert.strictEqual(error.message, "Magic Patterns did not report the connected user");
    }),
  );

  it.effect("refreshes an expired grant without a browser and keeps the rotated token", () =>
    onDisk(({ filePath }) =>
      Effect.gen(function* () {
        const refreshRequests: Array<URLSearchParams> = [];
        const tokenServer: typeof globalThis.fetch = (input, init) =>
          new Request(input, init).text().then((body) => {
            refreshRequests.push(new URLSearchParams(body));
            return Response.json({
              access_token: "mp-refreshed",
              refresh_token: "mp-refresh-2",
              expires_in: 3600,
            });
          });
        const file = yield* makeFileStore(filePath);
        yield* file.save({
          issueTracker: "magic-patterns",
          organization: email,
          actorUserId: "user_stub",
          oauthClientId: "mp-client",
          oauthTokenEndpoint: tokenEndpoint,
          oauthResource: endpoint,
          token: token("mp-stale", 0),
        });
        const store = yield* CredentialStore.CredentialStore;

        const credential = yield* store
          .bearerToken({
            key: `magic-patterns/${email}`,
            issueTracker: "magic-patterns",
            organization: email,
            tokenEnv: "MAGIC_PATTERNS_TOKEN",
            clientCredentials: null,
            oauthClientId: null,
          })
          .pipe(Effect.provideService(FetchHttpClient.Fetch, tokenServer));

        assert.strictEqual(Redacted.value(credential.token), "mp-refreshed");
        assert.deepStrictEqual(
          refreshRequests.map((request) => [
            request.get("client_id"),
            request.get("refresh_token"),
            request.get("resource"),
          ]),
          [["mp-client", "mp-refresh", endpoint]],
        );
        const saved = (yield* file.load)[0]?.token.refreshToken;
        assert.strictEqual(saved && Redacted.value(saved), "mp-refresh-2");
      }).pipe(Effect.provide(Layer.provide(credentialsLayer(filePath), FetchHttpClient.layer))),
    ),
  );
});
