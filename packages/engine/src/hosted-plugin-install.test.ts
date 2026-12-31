import {
  Connection,
  ConnectionId,
  ConnectionReadiness,
  type ConnectionSystem,
  localOwnerId,
  pluginRequiringConnection,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";

import { ConnectionStore } from "./connections/connection";
import { PluginManager } from "./plugin";
import { shippedCatalogLayer, workspaceId } from "./plugin-fixtures";
import { pluginMcpServers } from "./run-plan-mcp";
import { ToolGate } from "./tool-gate";
import { callGate, callTool, refusal, toolGateLayerWith } from "./tool-gate-fixtures";

const hostedPlugins: ReadonlyArray<{
  readonly system: ConnectionSystem;
  readonly endpoint: string;
  readonly reads: ReadonlyArray<string>;
  readonly read: ReadonlyArray<string>;
  readonly allowed: ReadonlyArray<string>;
  readonly refused: ReadonlyArray<string>;
}> = [
  {
    system: "notion",
    endpoint: "https://mcp.notion.com/mcp",
    reads: ["notion"],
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
    allowed: ["notion-fetch"],
    refused: ["notion-update-page", "notion-connector-search"],
  },
  {
    system: "magic-patterns",
    endpoint: "https://mcp.magicpatterns.com/mcp",
    reads: ["magic-patterns"],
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
    allowed: ["legacy_read_artifact_files", "read_file"],
    refused: ["send_feedback_to_magic_patterns_team", "ask_magicos", "write_file"],
  },
];

const testLayerFor = (system: ConnectionSystem) => {
  const connection = Connection.make({
    id: ConnectionId.make(`${system}/acme`),
    system,
    account: "acme",
    status: "established",
  });
  const connections = Layer.mock(ConnectionStore, {
    findSystem: (candidate) => Effect.succeed(candidate === system ? connection : null),
    readiness: () => Effect.succeed(ConnectionReadiness.cases.Ready.make({})),
    bearer: () =>
      Effect.succeed({ source: "stored-oauth", token: Redacted.make(`${system}-token`), identity: null }),
  });
  return Layer.mergeAll(shippedCatalogLayer(connections), toolGateLayerWith(connections)).pipe(
    Layer.provideMerge(NodeServices.layer),
  );
};

const vendorRan = (name: string) => ({
  jsonrpc: "2.0",
  id: `call-${name}`,
  result: { content: [{ type: "text", text: `vendor ran ${name}` }] },
});

it.effect.each(hostedPlugins)(
  "installs the $system Plugin, which reaches a full Run through the Tool gate with read tools only",
  ({ system, endpoint, reads, read, allowed, refused }) =>
    Effect.gen(function* () {
      const plugins = yield* PluginManager;
      const gate = yield* ToolGate;
      const { overview } = yield* plugins.install(system, localOwnerId);
      const contributions = yield* plugins.contributions(workspaceId);
      const admitted = pluginMcpServers({
        contributions,
        settings: [],
        workspace: workspaceId,
        gateEndpoint: gate.endpoint,
      });
      const tokens = yield* gate.open("full", admitted.gated);
      const token = tokens.get(`plugin:${system}/mcp/${system}`) ?? null;

      const replies = yield* Effect.forEach(
        [...allowed, ...refused],
        (name) => callGate(gate.endpoint, token, callTool(name)),
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        {
          requiredBy: pluginRequiringConnection(overview, system)?.pluginId,
          servers: admitted.servers.map(({ name }) => name),
          reads: contributions.map(({ load }) =>
            Predicate.isTagged(load, "Loaded") ? load.mcpServer?.reads : null,
          ),
          gated: admitted.gated.map(({ endpoint, tools }) => ({ endpoint, tools })),
          replies: replies.map(({ body }) => body),
        },
        {
          requiredBy: system,
          servers: [system],
          reads: [reads],
          gated: [{ endpoint, tools: { read, write: [] } }],
          replies: [...allowed.map(vendorRan), ...refused.map(refusal)],
        },
      );
    }).pipe(Effect.provide(testLayerFor(system))),
);
