import type { CredentialStore } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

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
});
