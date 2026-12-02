import { Connection, ConnectionId, localOwnerId, pluginRequiringConnection } from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import { ConnectionStore } from "./connection";
import { PluginManager } from "./plugin";
import { shippedCatalogLayer, workspaceId } from "./plugin-fixtures";
import { pluginMcpServers } from "./run-plan-mcp";
import { ToolGate } from "./tool-gate";
import { callGate, callTool, refusal, toolGateLayerWith } from "./tool-gate-fixtures";

const notionConnection = Connection.make({
  id: ConnectionId.make("notion/acme"),
  system: "notion",
  account: "acme",
  status: "established",
});

const notionConnectionStore = Layer.mock(ConnectionStore, {
  findSystem: (system) => Effect.succeed(system === "notion" ? notionConnection : null),
  readiness: () => Effect.succeed({ _tag: "Ready" }),
  bearer: () =>
    Effect.succeed({ source: "stored-oauth", token: Redacted.make("notion-token"), identity: null }),
});

const testLayer = Layer.mergeAll(
  shippedCatalogLayer(notionConnectionStore),
  toolGateLayerWith(notionConnectionStore),
).pipe(Layer.provideMerge(NodeServices.layer));

it.effect(
  "installs the notion Plugin, which reaches a full Run through the Tool gate with read tools only",
  () =>
    Effect.gen(function* () {
      const plugins = yield* PluginManager;
      const gate = yield* ToolGate;
      const { overview } = yield* plugins.install("notion", localOwnerId);
      const contributions = yield* plugins.contributions(workspaceId);
      const admitted = pluginMcpServers({
        contributions,
        settings: [],
        workspace: workspaceId,
        gateEndpoint: gate.endpoint,
      });
      const tokens = yield* gate.open("full", admitted.gated);
      const token = tokens.get("plugin:notion/mcp/notion") ?? null;

      const replies = yield* Effect.forEach(
        ["notion-fetch", "notion-update-page", "notion-connector-search"],
        (name) => callGate(gate.endpoint, token, callTool(name)),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        {
          requiredBy: pluginRequiringConnection(overview, "notion")?.pluginId,
          servers: admitted.servers.map(({ name }) => name),
          reads: contributions.map(({ load }) => (load._tag === "Loaded" ? load.mcpServer?.reads : null)),
          gated: admitted.gated.map(({ endpoint, tools }) => ({ endpoint, tools })),
          replies: replies.map(({ body }) => body),
        },
        {
          requiredBy: "notion",
          servers: ["notion"],
          reads: [["notion"]],
          gated: [
            {
              endpoint: "https://mcp.notion.com/mcp",
              tools: {
                read: [
                  "notion-search",
                  "notion-fetch",
                  "notion-get-comments",
                  "notion-query-data-sources",
                  "notion-query-multiple-data-sources",
                  "notion-list-page-backlinks",
                  "notion-get-self",
                  "notion-get-users",
                ],
                write: [],
              },
            },
          ],
          replies: [
            {
              jsonrpc: "2.0",
              id: "call-notion-fetch",
              result: { content: [{ type: "text", text: "vendor ran notion-fetch" }] },
            },
            refusal("notion-update-page"),
            refusal("notion-connector-search"),
          ],
        },
      );
    }).pipe(Effect.provide(testLayer)),
);
