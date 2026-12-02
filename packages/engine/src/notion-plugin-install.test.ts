import {
  Connection,
  ConnectionId,
  localOwnerId,
  pluginRequiringConnection,
  type RunPlanPolicyProfile,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";

import { ConnectionStore } from "./connection";
import { PluginManager } from "./plugin";
import { shippedCatalogLayer, workspaceId } from "./plugin-fixtures";
import { pluginMcpServers } from "./run-plan-mcp";
import { ToolGate } from "./tool-gate";
import { callGate, toolGateLayerWith } from "./tool-gate-fixtures";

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

const callTool = (name: string) => ({
  jsonrpc: "2.0",
  id: name,
  method: "tools/call",
  params: { name, arguments: {} },
});

const refusal = (name: string) => ({
  jsonrpc: "2.0",
  id: name,
  error: { code: -32602, message: "The Tool gate does not allow this Tool for the Run" },
});

const connectNotion = Effect.fn("NotionPluginTest.connectNotion")(function* () {
  const plugins = yield* PluginManager;
  const { overview } = yield* plugins.install("notion", localOwnerId);
  const gate = yield* ToolGate;
  return {
    requiredBy: pluginRequiringConnection(overview, "notion")?.pluginId,
    admitted: pluginMcpServers({
      contributions: yield* plugins.contributions(workspaceId),
      settings: [],
      workspace: workspaceId,
      gateEndpoint: gate.endpoint,
    }),
  };
});

describe("notion Plugin", () => {
  it.effect.each<{ readonly profile: RunPlanPolicyProfile }>([{ profile: "read-only" }, { profile: "full" }])(
    "reaches a $profile Run through the Tool gate with Notion read tools only",
    ({ profile }) =>
      Effect.gen(function* () {
        const { requiredBy, admitted } = yield* connectNotion();
        const gate = yield* ToolGate;
        const tokens = yield* gate.open(profile, admitted.gated);
        const token = tokens.get("plugin:notion/mcp/notion") ?? null;

        const replies = yield* Effect.forEach(
          ["notion-fetch", "notion-update-page", "notion-connector-search"],
          (name) => callGate(gate.endpoint, token, callTool(name)),
          { concurrency: 1 },
        );

        assert.deepStrictEqual(
          {
            requiredBy,
            servers: admitted.servers.map(({ name }) => name),
            replies: replies.map(({ body }) => body),
          },
          {
            requiredBy: "notion",
            servers: ["notion"],
            replies: [
              {
                jsonrpc: "2.0",
                id: "notion-fetch",
                result: { content: [{ type: "text", text: "vendor ran notion-fetch" }] },
              },
              refusal("notion-update-page"),
              refusal("notion-connector-search"),
            ],
          },
        );
      }).pipe(Effect.provide(testLayer)),
  );
});
