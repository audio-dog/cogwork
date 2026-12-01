import { Granola } from "@cogwork/engine";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import { type GranolaLoginConfig, granolaLoginLayer, makeTokenRefresh } from "./granola-login";
import { approvingBrowser, fakeMcpServer, freePort } from "./mcp-oauth-fixtures";

describe("Granola browser login", () => {
  it.live("registers dynamically, catches the loopback callback, and returns tokens", () =>
    Effect.gen(function* () {
      const { endpoint, registrations, refreshRequests } = yield* fakeMcpServer("granola");
      const callbackPort = yield* freePort();
      const config: GranolaLoginConfig = { endpoint, redirectPort: callbackPort };
      const http = yield* HttpClient.HttpClient;

      const loginContext = yield* Layer.build(granolaLoginLayer(config, approvingBrowser(http)));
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
