import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";

import { approvingBrowser, fakeMcpServer, freePort } from "./mcp-oauth-fixtures";
import * as McpOAuth from "./mcp-oauth-login";

describe("MCP OAuth login", () => {
  it.live("registers with the client name and requested scopes", () =>
    Effect.gen(function* () {
      const { endpoint, registrations } = yield* fakeMcpServer("vendor");
      const http = yield* HttpClient.HttpClient;
      yield* McpOAuth.login({
        endpoint,
        redirectPort: yield* freePort(),
        clientName: "Cogwork",
        scopes: ["notes:read", "pages:read"],
        loginName: "Vendor",
      }).pipe(Effect.provide(approvingBrowser(http)));

      assert.deepStrictEqual(
        registrations.map((registration) => [registration["client_name"], registration["scope"]]),
        [["Cogwork", "notes:read pages:read"]],
      );
    }).pipe(
      Effect.scoped,
      Effect.provide(Layer.mergeAll(FetchHttpClient.layer, NodeCrypto.layerSecureRandom)),
    ),
  );
});
