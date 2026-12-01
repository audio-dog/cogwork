import {
  type ContributionSettingRow,
  contributionSettingApplies,
  defaultContributionEnabled,
  type FileContribution,
  type PluginContribution,
  PluginContributionLoad,
  type PluginMcpServer,
  resolveContributionEnabled,
  RunPlanDroppedCandidate,
  RunPlanMcpServer,
  RunPlanResolutionCandidate,
  RunPlanResolutionTrace,
  type WorkspaceId,
} from "@cogwork/contracts";
import * as Arr from "effect/Array";
import * as Result from "effect/Result";

interface McpServerSetting {
  readonly contribution: Pick<FileContribution, "id" | "authority">;
  readonly settings: ReadonlyArray<ContributionSettingRow>;
  readonly workspace: WorkspaceId;
}

export const mcpServerSwitchedOn = ({ contribution, settings, workspace }: McpServerSetting) =>
  resolveContributionEnabled(
    settings.filter(
      ({ contribution: { id }, scope }) =>
        id === contribution.id && contributionSettingApplies(scope, workspace),
    ),
  ) ?? defaultContributionEnabled(contribution.authority);

const toolGatePending = "Tool gate pending";

const readyServer = (server: PluginMcpServer | undefined) =>
  server?.credentialAvailable ? Result.succeed(server) : Result.fail("its required Connection is not ready");

const readinessOf = PluginContributionLoad.match({
  Loaded: ({ mcpServer }) => readyServer(mcpServer),
  Failed: ({ reason }) => Result.fail(reason),
});

const memberOf = (contribution: PluginContribution, server: PluginMcpServer) =>
  RunPlanMcpServer.make({
    identity: contribution.id,
    name: contribution.localName,
    projectedName: contribution.localName,
    endpoint: server.endpoint,
    authenticated: server.secretEnv !== null || server.connectionId !== undefined,
    unavailableReason: toolGatePending,
  });

interface PluginMcpInput {
  readonly contributions: ReadonlyArray<PluginContribution>;
  readonly settings: ReadonlyArray<ContributionSettingRow>;
  readonly workspace: WorkspaceId;
}

export const pluginMcpServers = ({ contributions, settings, workspace }: PluginMcpInput) => {
  const candidates = contributions.filter(
    (contribution) =>
      contribution.kind === "mcp-server" && mcpServerSwitchedOn({ contribution, settings, workspace }),
  );
  const [admitted, dropped] = Arr.partition(candidates, (contribution) => {
    const candidate = RunPlanResolutionCandidate.make({
      scope: workspace,
      level: contribution.authority,
      source: contribution.file,
      value: contribution.id,
    });
    return Result.match(readinessOf(contribution.load), {
      onSuccess: (server) => Result.succeed({ candidate, member: memberOf(contribution, server) }),
      onFailure: (reason) => Result.fail(RunPlanDroppedCandidate.make({ candidate, reason })),
    });
  });
  const trace = RunPlanResolutionTrace.make({
    key: "mcp",
    operator: "union-values",
    winner: null,
    contributors: admitted.map(({ candidate }) => candidate),
    shadowed: [],
    dropped,
  });
  return {
    servers: admitted.map(({ member }) => member),
    resolution: candidates.length === 0 ? [] : [trace],
  };
};

export type PluginMcpServers = ReturnType<typeof pluginMcpServers>;
