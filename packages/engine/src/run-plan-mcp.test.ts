import { type ContributionSettingRow, type PluginContribution, WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";

import { pluginMcpServers } from "./run-plan-mcp";

const workspace = WorkspaceId.make("cogwork");

const linearServer = (load: PluginContribution["load"]): PluginContribution => ({
  id: "plugin:linear/mcp/linear",
  authority: "plugin:linear",
  kind: "mcp-server",
  localName: "linear",
  summary: "Linear MCP server",
  file: "/plugins/linear/mcp/linear.json",
  load,
});

const ready = linearServer({
  _tag: "Loaded",
  mcpServer: {
    endpoint: "https://mcp.linear.app/mcp",
    secretEnv: "LINEAR_API_KEY",
    tools: { read: ["list_issues"], write: [] },
    credentialAvailable: true,
  },
});

const switchedOff: ContributionSettingRow = {
  contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
  scope: { _tag: "PrivateWorkspaceOverlay", workspace },
  enabled: false,
};

describe("pluginMcpServers", () => {
  it.each([
    {
      name: "admits a server that is on and ready, without projecting it",
      contribution: ready,
      settings: [],
      expected: { servers: [["plugin:linear/mcp/linear", "Tool gate pending"]], dropped: [] },
    },
    {
      name: "keeps out a server that its setting switches off",
      contribution: ready,
      settings: [switchedOff],
      expected: { servers: [], dropped: [] },
    },
    {
      name: "keeps out a server whose file did not load, with the load reason",
      contribution: linearServer({ _tag: "Failed", reason: "Missing key at tools" }),
      settings: [],
      expected: { servers: [], dropped: ["Missing key at tools"] },
    },
  ])("$name", ({ contribution, settings, expected }) => {
    const { servers, resolution } = pluginMcpServers({ contributions: [contribution], settings, workspace });

    assert.deepStrictEqual(
      {
        servers: servers.map(({ identity, unavailableReason }) => [identity, unavailableReason]),
        dropped: resolution.flatMap(({ dropped }) => dropped.map(({ reason }) => reason)),
      },
      expected,
    );
  });
});
