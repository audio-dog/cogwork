import {
  type Board,
  ContributionSettingScope,
  type ControlStore,
  contributionSettingApplies,
  PluginContributionLoad,
  type PluginItem,
  type PluginOverview,
} from "@cogwork/contracts";
import type * as Cause from "effect/Cause";
import * as Data from "effect/Data";
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";
import * as AsyncResult from "effect/reactivity/AsyncResult";

import {
  Authority,
  type ConfigurationPicture,
  type Contribution,
  Diagnostic,
  type InstalledPlugin,
  LoadState,
  McpReadiness,
  type ScopeRef,
  type Workspace,
  type WorkspaceId,
} from "./configuration-model";
import { withDanglingSettings } from "./configuration-picture";

export const pluginOverviewOf = <E>(
  board: PluginOverview | null,
  queried: AsyncResult.AsyncResult<PluginOverview, E>,
) => {
  if (board) return board;
  if (AsyncResult.isSuccess(queried)) return queried.value;
  return { plugins: [] };
};

export const pluginQueryFailure = <E>(
  queried: AsyncResult.AsyncResult<PluginOverview, E>,
): Cause.Cause<E> | null => (AsyncResult.isFailure(queried) ? queried.cause : null);

export type PluginLoadState = "loading" | "ready" | "failed";

declare const emptyVariant: unique symbol;
type EmptyVariant = { readonly [emptyVariant]?: never };

const pluginLoadStateOf = <E>(
  board: Pick<Board, "plugins"> | null,
  queried: AsyncResult.AsyncResult<PluginOverview, E>,
): PluginLoadState => {
  if (board?.plugins || AsyncResult.isSuccess(queried)) return "ready";
  if (AsyncResult.isFailure(queried)) return "failed";
  return "loading";
};

export type PluginDetailState = Data.TaggedEnum<{
  Loading: EmptyVariant;
  Failed: EmptyVariant;
  Missing: EmptyVariant;
  Ready: { readonly plugin: InstalledPlugin };
}>;

export const PluginDetailState = Data.taggedEnum<PluginDetailState>();

export const pluginDetailOf = (
  plugins: readonly InstalledPlugin[],
  pluginId: string,
  loadState: PluginLoadState,
): PluginDetailState => {
  const plugin = plugins.find((candidate) => candidate.record.pluginId === pluginId);
  if (plugin) return PluginDetailState.Ready({ plugin });
  if (loadState === "loading") return PluginDetailState.Loading({});
  if (loadState === "failed") return PluginDetailState.Failed({});
  return PluginDetailState.Missing({});
};

export const pluginSurfaceOf = <E>(
  board: Pick<Board, "plugins" | "pluginNotices"> | null,
  queried: AsyncResult.AsyncResult<PluginOverview, E>,
) => ({
  overview: pluginOverviewOf(board?.plugins ?? null, queried),
  notices: board?.pluginNotices ?? [],
  loadState: pluginLoadStateOf(board, queried),
});

const scopeOf = (setting: ControlStore["contributionSettings"][number]): ScopeRef =>
  ContributionSettingScope.match(setting.scope, {
    SettingsProfile: () => ({ kind: "settings-profile" }) satisfies ScopeRef,
    PrivateWorkspaceOverlay: ({ workspace }) =>
      ({ kind: "private-overlay", workspaceId: workspace }) satisfies ScopeRef,
  });

const settingApplies = (
  setting: ControlStore["contributionSettings"][number],
  contributionId: string,
  workspace: WorkspaceId | undefined,
) =>
  setting.contribution.id === contributionId && contributionSettingApplies(setting.scope, workspace ?? null);

const contributionWorkspaces = (
  contribution: PluginItem["contributions"][number],
  workspaces: readonly Workspace[],
) => {
  if (contribution.kind !== "mcp-server" || workspaces.length === 0) return [undefined];
  return workspaces.map((workspace) => workspace.id);
};

const readinessOf = (contribution: PluginItem["contributions"][number]) => {
  if (contribution.kind !== "mcp-server" || !PluginContributionLoad.guards.Loaded(contribution.load))
    return undefined;
  return contribution.load.mcpServer?.credentialAvailable
    ? McpReadiness.ready({})
    : McpReadiness["not-ready"]({ reason: "Connection needed" });
};

const settingRowOf = (setting: ControlStore["contributionSettings"][number]) => {
  const row = {
    scope: scopeOf(setting),
    value: setting.enabled,
    source: ContributionSettingScope.match(setting.scope, {
      SettingsProfile: () => "Control store",
      PrivateWorkspaceOverlay: () => "Private overlay",
    }),
  };
  if (!setting.diagnostic) return row;
  return {
    ...row,
    diagnostic: Diagnostic.dangling({ source: setting.diagnostic.source, detail: setting.diagnostic.detail }),
  };
};

const contributionOf = (
  plugin: PluginItem,
  contribution: PluginItem["contributions"][number],
  controlStore: ControlStore | null,
  workspace: WorkspaceId | undefined,
): Contribution => {
  const projected = {
    id: contribution.id,
    kind: contribution.kind,
    localName: contribution.localName,
    authority: Authority.plugin({ pluginId: plugin.pluginId }),
    summary: contribution.summary,
    file: contribution.file,
    definedAt: "settings-profile",
    load: PluginContributionLoad.match(contribution.load, {
      Loaded: () => LoadState.loaded({}),
      Failed: ({ reason }) => LoadState.failed({ reason }),
    }),
    rows: (controlStore?.contributionSettings ?? [])
      .filter((setting) => settingApplies(setting, contribution.id, workspace))
      .map(settingRowOf),
  } satisfies Contribution;
  const readiness = readinessOf(contribution);
  const located = workspace === undefined ? projected : { ...projected, definedIn: workspace };
  return readiness === undefined ? located : { ...located, readiness };
};

const installedPluginOf = (plugin: PluginItem): Option.Option<InstalledPlugin> => {
  if (!plugin.record) return Option.none();
  const connectionReady = plugin.contributions.some(
    (contribution) =>
      PluginContributionLoad.guards.Loaded(contribution.load) &&
      contribution.load.mcpServer?.credentialAvailable,
  );
  return Option.some({
    record: {
      pluginId: plugin.pluginId,
      resolvedIdentity: plugin.record.resolvedIdentity,
      principal: plugin.record.principal,
      installedAt: DateTime.formatIso(DateTime.makeUnsafe(plugin.record.installedAtMillis)),
    },
    name: plugin.name,
    summary: plugin.summary,
    manifestFailure: plugin.manifestFailure,
    contributionIds: plugin.contributions.map((contribution) => contribution.id),
    permissions: [
      { label: "Plugin files", detail: "Machine-local provisioned bundle", fidelity: "exact" },
      { label: "Contribution settings", detail: "User profile and private overlays", fidelity: "exact" },
    ],
    requiredConnections: plugin.requiredConnections,
    setup: plugin.requiredConnections.map((connection) => ({
      id: `${plugin.pluginId}:${connection}`,
      label: `Connect ${connection}`,
      detail: `Required by ${plugin.name}`,
      done: connectionReady,
    })),
  });
};

export const configurationWithPlugins = (
  base: ConfigurationPicture,
  overview: PluginOverview,
  controlStore: ControlStore | null,
): ConfigurationPicture => {
  const installed = overview.plugins.flatMap((plugin) => Option.toArray(installedPluginOf(plugin)));
  const contributions = overview.plugins.flatMap((plugin) =>
    plugin.record
      ? plugin.contributions.flatMap((contribution) =>
          contributionWorkspaces(contribution, base.workspaces).map((workspace) =>
            contributionOf(plugin, contribution, controlStore, workspace),
          ),
        )
      : [],
  );
  return {
    ...base,
    plugins: installed,
    catalogPlugins: overview.plugins
      .filter((plugin) => plugin.record === null)
      .map(({ pluginId, name, summary, resolvedIdentity, manifestFailure }) => ({
        pluginId,
        name,
        summary,
        resolvedIdentity,
        manifestFailure,
      })),
    contributions: [
      ...base.contributions.filter((contribution) => !Authority.$is("plugin")(contribution.authority)),
      ...withDanglingSettings(contributions, controlStore?.contributionSettings ?? []),
    ],
  };
};
