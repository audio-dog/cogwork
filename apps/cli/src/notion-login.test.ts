import { CredentialStore } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { layer as credentialsLayer, makeFileStore } from "./credentials";
import { onDisk } from "./credentials-fixtures";
import { notionGrant } from "./notion-login";

const endpoint = "https://notion.example/mcp";
const workspaceId = "workspace-stub";

const notionSelf = `{"workspace":{"id":"${workspaceId}","name":"Stub Workspace"},"user":{"type":"person","id":"user-stub","name":"Stub Person","email":"person@example.com"}}`;

const decodeJsonRpc = Schema.decodeUnknownPromise(
  Schema.fromJsonString(
    Schema.Struct({
      id: Schema.optional(Schema.Union([Schema.Finite, Schema.String])),
      method: Schema.String,
    }),
  ),
);

const mcpResults = new Map<string, unknown>([
  [
    "initialize",
    {
      protocolVersion: "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "Notion", version: "1" },
    },
  ],
  ["tools/call", { content: [{ type: "text", text: notionSelf }] }],
]);

const mcpReply = ({ id, method }: { readonly id?: number | string; readonly method: string }) => {
  if (id === undefined) return new Response(null, { status: 202 });
  return Response.json({ jsonrpc: "2.0", id, result: mcpResults.get(method) });
};

const notionMcp: typeof globalThis.fetch = (input, init) => {
  const request = new Request(input, init);
  if (request.headers.get("authorization") !== "Bearer notion-access") {
    return Promise.resolve(new Response(null, { status: 401 }));
  }
  if (request.method !== "POST") return Promise.resolve(new Response(null, { status: 405 }));
  return request.text().then(decodeJsonRpc).then(mcpReply);
};

const token = (accessToken: string, expiresAtMillis: number): CredentialStore.StoredToken => ({
  accessToken: Redacted.make(accessToken),
  refreshToken: Redacted.make("notion-refresh"),
  expiresAtMillis,
  scopes: [],
});

describe("Notion browser login", () => {
  it.effect("connects as the workspace Notion reports and keeps the registered client", () =>
    Effect.gen(function* () {
      const { credential, person } = yield* notionGrant(endpoint, {
        clientId: "notion-client",
        tokenEndpoint: "https://notion.example/token",
        resource: endpoint,
        token: token("notion-access", Number.MAX_SAFE_INTEGER),
        idToken: undefined,
      });

      assert.deepStrictEqual(
        [credential.issueTracker, credential.organization, credential.actorUserId, credential.oauthClientId],
        ["notion", workspaceId, "user-stub", "notion-client"],
      );
      assert.deepStrictEqual(person, { id: "user-stub", name: "Stub Person", email: "person@example.com" });
    }).pipe(Effect.provideService(FetchHttpClient.Fetch, notionMcp)),
  );

  it.effect("sends one refresh request when two callers refresh one grant, and keeps the rotated token", () =>
    onDisk(({ filePath }) =>
      Effect.gen(function* () {
        const refreshRequests: Array<URLSearchParams> = [];
        const tokenEndpoint: typeof globalThis.fetch = (input, init) =>
          new Request(input, init).text().then((body) => {
            refreshRequests.push(new URLSearchParams(body));
            return Response.json({
              access_token: "notion-refreshed",
              refresh_token: "notion-refresh-2",
              expires_in: 28_800,
            });
          });
        const file = yield* makeFileStore(filePath);
        yield* file.save({
          issueTracker: "notion",
          organization: workspaceId,
          actorUserId: "user-stub",
          oauthClientId: "notion-client",
          oauthTokenEndpoint: "https://notion.example/token",
          oauthResource: endpoint,
          token: token("notion-stale", 0),
        });
        const store = yield* CredentialStore.CredentialStore;
        const account: CredentialStore.CredentialAccount = {
          key: `notion/${workspaceId}`,
          issueTracker: "notion",
          organization: workspaceId,
          tokenEnv: "NOTION_TOKEN",
          clientCredentials: null,
          oauthClientId: null,
        };

        const tokens = yield* Effect.all([store.bearerToken(account), store.bearerToken(account)], {
          concurrency: "unbounded",
        }).pipe(Effect.provideService(FetchHttpClient.Fetch, tokenEndpoint));

        assert.deepStrictEqual(
          tokens.map((credential) => Redacted.value(credential.token)),
          ["notion-refreshed", "notion-refreshed"],
        );
        assert.deepStrictEqual(
          refreshRequests.map((request) => [request.get("client_id"), request.get("refresh_token")]),
          [["notion-client", "notion-refresh"]],
        );
        const saved = (yield* file.load)[0]?.token.refreshToken;
        assert.strictEqual(saved && Redacted.value(saved), "notion-refresh-2");
      }).pipe(Effect.provide(Layer.provide(credentialsLayer(filePath), FetchHttpClient.layer))),
    ),
  );
});
