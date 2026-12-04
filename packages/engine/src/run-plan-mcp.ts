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

import type { GatedMcpServer } from "./tool-gate";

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

const connectionNotReady = "its required Connection is not ready";

const unreadyReasons = [
  { applies: (server: PluginMcpServer) => !server.credentialAvailable, reason: connectionNotReady },
  {
    applies: (server: PluginMcpServer) => server.secretEnv !== null && server.connectionId === undefined,
    reason: "its file names a secret, and the Tool gate resolves a bearer only from a Connection",
  },
];

const readyServer = (server: PluginMcpServer | undefined) => {
  if (!server) return Result.fail(connectionNotReady);
  const unready = unreadyReasons.find(({ applies }) => applies(server));
  return unready ? Result.fail(unready.reason) : Result.succeed(server);
};

const readinessOf = PluginContributionLoad.match({
  Loaded: ({ mcpServer }) => readyServer(mcpServer),
  Failed: ({ reason }) => Result.fail(reason),
});

const memberOf = (contribution: PluginContribution, gateEndpoint: string) =>
  RunPlanMcpServer.make({
    identity: contribution.id,
    name: contribution.localName,
    projectedName: contribution.localName,
    endpoint: gateEndpoint,
    authenticated: true,
    unavailableReason: null,
  });

const gatedServerOf = (contribution: PluginContribution, server: PluginMcpServer): GatedMcpServer => ({
  identity: contribution.id,
  endpoint: server.endpoint,
  tools: server.tools,
  connectionId: server.connectionId ?? null,
});

const admissionOf = (workspace: WorkspaceId, gateEndpoint: string) => (contribution: PluginContribution) => {
  const candidate = RunPlanResolutionCandidate.make({
    scope: workspace,
    level: contribution.authority,
    source: contribution.file,
    value: contribution.id,
  });
  return Result.match(readinessOf(contribution.load), {
    onSuccess: (server) =>
      Result.succeed({
        candidate,
        member: memberOf(contribution, gateEndpoint),
        gated: gatedServerOf(contribution, server),
      }),
    onFailure: (reason) => Result.fail(RunPlanDroppedCandidate.make({ candidate, reason })),
  });
};

export interface PluginMcpInput {
  readonly contributions: ReadonlyArray<PluginContribution>;
  readonly settings: ReadonlyArray<ContributionSettingRow>;
  readonly workspace: WorkspaceId;
  readonly gateEndpoint: string;
}

export const pluginMcpServers = ({ contributions, settings, workspace, gateEndpoint }: PluginMcpInput) => {
  const candidates = contributions.filter(
    (contribution) =>
      contribution.kind === "mcp-server" && mcpServerSwitchedOn({ contribution, settings, workspace }),
  );
  const [admitted, dropped] = Arr.partition(candidates, admissionOf(workspace, gateEndpoint));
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
    gated: admitted.map(({ gated }) => gated),
    resolution: candidates.length === 0 ? [] : [trace],
  };
};

export type PluginMcpServers = ReturnType<typeof pluginMcpServers>;
