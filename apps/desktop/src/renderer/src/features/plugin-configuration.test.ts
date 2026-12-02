import {
  ContributionSettingDiagnostic,
  ContributionSettingScope,
  defaultControlStore,
  initialBoard,
  localOwnerId,
  PluginContributionLoad,
  type PluginOverview,
  WorkspaceId,
} from "@cogwork/contracts";
import { describe, expect, it } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as AsyncResult from "effect/reactivity/AsyncResult";

import { placeholderConfiguration } from "../testing/configuration";
import { Diagnostic, McpReadiness } from "./configuration-model";
import { resolveEnablement, viewOf } from "./configuration-resolve";
import {
  configurationWithPlugins,
  PluginDetailState,
  pluginDetailOf,
  pluginOverviewOf,
  pluginQueryFailure,
  pluginSurfaceOf,
} from "./plugin-configuration";

const overview: PluginOverview = {
  plugins: [
    {
      pluginId: "linear",
      name: "Linear",
      summary: "Linear tools",
      record: {
        pluginId: "linear",
        resolvedIdentity: "linear@1.0.0",
        principal: localOwnerId,
        installedAtMillis: 1,
      },
      resolvedIdentity: "linear@1.0.0",
      requiredConnections: ["linear"],
      contributions: [
        {
          id: "plugin:linear/mcp/linear",
          authority: "plugin:linear",
          kind: "mcp-server",
          localName: "linear",
          summary: "Linear MCP",
          file: "/plugins/linear/mcp/linear.json",
          load: PluginContributionLoad.cases.Loaded.make({
            mcpServer: {
              endpoint: "https://mcp.linear.app/mcp",
              secretEnv: "LINEAR_API_KEY",
              tools: { read: [], write: [] },
              reads: [],
              credentialAvailable: false,
            },
          }),
        },
      ],
      manifestFailure: null,
    },
    {
      pluginId: "github",
      name: "GitHub",
      summary: "GitHub tools",
      record: null,
      resolvedIdentity: "github@1.0.0",
      requiredConnections: ["github"],
      contributions: [],
      manifestFailure: null,
    },
  ],
};

describe("configurationWithPlugins", () => {
  it("projects installed, attention, and catalog data", () => {
    const picture = configurationWithPlugins(placeholderConfiguration, overview, {
      ...defaultControlStore,
      contributionSettings: [
        {
          contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
          scope: ContributionSettingScope.cases.SettingsProfile.make({}),
          enabled: true,
        },
      ],
    });

    expect(picture.plugins.map((plugin) => plugin.record.pluginId)).toEqual(["linear"]);
    expect(picture.catalogPlugins.map((plugin) => plugin.pluginId)).toEqual(["github"]);
    expect(picture.contributions.at(-1)?.rows[0]?.value).toBe(true);
    expect(McpReadiness.$is("not-ready")(picture.contributions.at(-1)?.readiness)).toBe(true);
  });

  it("projects Plugin MCP enablement for each workspace overlay", () => {
    const firstWorkspace = placeholderConfiguration.workspaces.at(0);
    if (!firstWorkspace) throw new Error("fixture needs a workspace");
    const picture = configurationWithPlugins(placeholderConfiguration, overview, {
      ...defaultControlStore,
      contributionSettings: [
        {
          contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
          scope: ContributionSettingScope.cases.SettingsProfile.make({}),
          enabled: true,
        },
        {
          contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
          scope: ContributionSettingScope.cases.PrivateWorkspaceOverlay.make({
            workspace: firstWorkspace.id,
          }),
          enabled: false,
        },
      ],
    });

    const instances = picture.contributions.filter(
      (contribution) => contribution.id === "plugin:linear/mcp/linear",
    );

    expect(
      instances.map((contribution) => ({
        workspace: contribution.definedIn,
        enabled: resolveEnablement(contribution, viewOf(contribution)).effective,
      })),
    ).toEqual(
      picture.workspaces.map((workspace) => ({
        workspace: workspace.id,
        enabled: workspace.id !== firstWorkspace.id,
      })),
    );
  });

  it("projects a dangling Plugin overlay for a removed workspace", () => {
    const removed = WorkspaceId.make("removed");
    const picture = configurationWithPlugins(placeholderConfiguration, overview, {
      ...defaultControlStore,
      contributionSettings: [
        {
          contribution: { id: "plugin:linear/mcp/linear", kind: "mcp-server" },
          scope: ContributionSettingScope.cases.PrivateWorkspaceOverlay.make({ workspace: removed }),
          enabled: false,
          diagnostic: ContributionSettingDiagnostic.make({
            source: "Control store",
            detail: "No loaded MCP server has this identity.",
          }),
        },
      ],
    });

    const instances = picture.contributions.filter(
      (contribution) => contribution.id === "plugin:linear/mcp/linear",
    );
    const live = instances.filter((contribution) => contribution.definedIn !== removed);
    const dangling = instances.find((contribution) => contribution.definedIn === removed);

    expect(live.every((contribution) => contribution.rows.length === 0)).toBe(true);
    expect(dangling?.rows).toEqual([
      {
        scope: { kind: "private-overlay", workspaceId: removed },
        value: false,
        source: "Control store",
        diagnostic: Diagnostic.dangling({
          source: "Control store",
          detail: "No loaded MCP server has this identity.",
        }),
      },
    ]);
  });

  it("keeps a catalog query failure visible", () => {
    const cause = Cause.fail(new Error("catalog unreadable"));
    const failed = AsyncResult.failure<PluginOverview, Error>(cause);

    expect(pluginOverviewOf(null, failed)).toEqual({ plugins: [] });
    expect(pluginQueryFailure(failed)).toBe(cause);
  });

  it("uses the latest live Plugin event after a mutation", () => {
    const queried = AsyncResult.success(overview);
    const live = {
      ...initialBoard,
      plugins: { plugins: [] },
      pluginNotices: ["GitHub remains connected."],
    };

    expect(pluginSurfaceOf(live, queried)).toEqual({
      overview: { plugins: [] },
      notices: ["GitHub remains connected."],
      loadState: "ready",
    });
  });

  it("stays loading until Plugin data settles", () => {
    expect(pluginSurfaceOf(null, AsyncResult.initial()).loadState).toBe("loading");
  });

  it("keeps a deep-linked Plugin route while data loads", () => {
    expect(pluginDetailOf([], "linear", "loading")).toEqual(PluginDetailState.Loading({}));
    expect(pluginDetailOf([], "linear", "ready")).toEqual(PluginDetailState.Missing({}));
  });
});
