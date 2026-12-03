import {
  type ContributionSettingRow,
  type PluginContribution,
  PluginContributionLoad,
  PrivateWorkspaceOverlayScope,
  WorkspaceId,
} from "@cogwork/contracts";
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

const secretWithoutConnection = linearServer(
  PluginContributionLoad.cases.Loaded.make({
    mcpServer: {
      endpoint: "https://mcp.linear.app/mcp",
      secretEnv: "LINEAR_API_KEY",
      tools: { read: ["list_issues"], write: [] },
      reads: [],
      credentialAvailable: true,
    },
  }),
);

const switchedOff: ContributionSettingRow = {
  contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
  scope: PrivateWorkspaceOverlayScope.make({ workspace }),
  enabled: false,
};

describe("pluginMcpServers", () => {
  it.each([
    {
      name: "keeps out a server that its setting switches off",
      contribution: secretWithoutConnection,
      settings: [switchedOff],
      expected: { servers: [], dropped: [] },
    },
    {
      name: "keeps out a server whose file names a secret but has no Connection for the Tool gate",
      contribution: secretWithoutConnection,
      settings: [],
      expected: {
        servers: [],
        dropped: ["its file names a secret, and the Tool gate resolves a bearer only from a Connection"],
      },
    },
    {
      name: "keeps out a server whose file did not load, with the load reason",
      contribution: linearServer(
        PluginContributionLoad.cases.Failed.make({ reason: "Missing key at tools" }),
      ),
      settings: [],
      expected: { servers: [], dropped: ["Missing key at tools"] },
    },
  ])("$name", ({ contribution, settings, expected }) => {
    const { servers, resolution } = pluginMcpServers({
      contributions: [contribution],
      settings,
      workspace,
      gateEndpoint: "http://127.0.0.1:4100/mcp",
    });

    assert.deepStrictEqual(
      {
        servers: servers.map(({ identity }) => identity),
        dropped: resolution.flatMap(({ dropped }) => dropped.map(({ reason }) => reason)),
      },
      expected,
    );
  });
});
