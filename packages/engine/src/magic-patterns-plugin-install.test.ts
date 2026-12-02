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

const magicPatternsConnection = Connection.make({
  id: ConnectionId.make("magic-patterns/acme"),
  system: "magic-patterns",
  account: "acme",
  status: "established",
});

const magicPatternsConnectionStore = Layer.mock(ConnectionStore, {
  findSystem: (system) => Effect.succeed(system === "magic-patterns" ? magicPatternsConnection : null),
  readiness: () => Effect.succeed({ _tag: "Ready" }),
  bearer: () =>
    Effect.succeed({ source: "stored-oauth", token: Redacted.make("magic-patterns-token"), identity: null }),
});

const testLayer = Layer.mergeAll(
  shippedCatalogLayer(magicPatternsConnectionStore),
  toolGateLayerWith(magicPatternsConnectionStore),
).pipe(Layer.provideMerge(NodeServices.layer));

const vendorRan = (name: string) => ({
  jsonrpc: "2.0",
  id: `call-${name}`,
  result: { content: [{ type: "text", text: `vendor ran ${name}` }] },
});

it.effect(
  "installs the magic-patterns Plugin, which reaches a full Run through the Tool gate with read tools only",
  () =>
    Effect.gen(function* () {
      const plugins = yield* PluginManager;
      const gate = yield* ToolGate;
      const { overview } = yield* plugins.install("magic-patterns", localOwnerId);
      const admitted = pluginMcpServers({
        contributions: yield* plugins.contributions(workspaceId),
        settings: [],
        workspace: workspaceId,
        gateEndpoint: gate.endpoint,
      });
      const tokens = yield* gate.open("full", admitted.gated);
      const token = tokens.get("plugin:magic-patterns/mcp/magic-patterns") ?? null;

      const replies = yield* Effect.forEach(
        [
          "legacy_read_artifact_files",
          "read_file",
          "send_feedback_to_magic_patterns_team",
          "ask_magicos",
          "write_file",
        ],
        (name) => callGate(gate.endpoint, token, callTool(name)),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        {
          requiredBy: pluginRequiringConnection(overview, "magic-patterns")?.pluginId,
          servers: admitted.servers.map(({ name }) => name),
          gated: admitted.gated.map(({ endpoint, tools }) => ({ endpoint, tools })),
          replies: replies.map(({ body }) => body),
        },
        {
          requiredBy: "magic-patterns",
          servers: ["magic-patterns"],
          gated: [
            {
              endpoint: "https://mcp.magicpatterns.com/mcp",
              tools: {
                read: [
                  "legacy_list_design_systems",
                  "legacy_get_editor_id_from_url",
                  "legacy_get_inspiration_document",
                  "legacy_get_design_status",
                  "legacy_read_recent_message_history",
                  "legacy_list_version_history",
                  "legacy_get_artifact",
                  "legacy_read_artifact_files",
                  "legacy_get_design_system",
                  "legacy_read_design_system_files",
                  "list_os",
                  "read_os_guide",
                  "list_files",
                  "read_file",
                  "grep",
                  "glob",
                  "read_magic_patterns_design",
                  "read_magic_patterns_design_files",
                  "grep_magic_patterns_design",
                ],
                write: [],
              },
            },
          ],
          replies: [
            vendorRan("legacy_read_artifact_files"),
            vendorRan("read_file"),
            refusal("send_feedback_to_magic_patterns_team"),
            refusal("ask_magicos"),
            refusal("write_file"),
          ],
        },
      );
    }).pipe(Effect.provide(testLayer)),
);
