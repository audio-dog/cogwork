import {
  type Board,
  ContributionSettingDiagnostic,
  ContributionSettingScope,
  IssueTrackerType,
  LocalContribution,
  WorkspaceId,
  WorkspaceState,
} from "@cogwork/contracts";
import { describe, expect, it } from "vitest";

import { Authority, Diagnostic, LoadState } from "./configuration-model";
import { configurationPicture } from "./configuration-picture";

const workspace = WorkspaceId.make("example");
const github = IssueTrackerType.make("github");
const workspaceRecord = (displayName: string, checkoutPath: string) => ({
  displayName,
  checkoutPath,
  issueTracker: { type: github, connectionId: "unbound" as const },
  linearHistory: false,
});
const registeredWorkspace = WorkspaceState.cases.Registered.make({
  id: workspace,
  displayName: "Example",
  checkoutPath: "/repos/example",
  issueTracker: github,
  record: workspaceRecord("Example", "/repos/example"),
  contributions: [
    {
      id: "local:repo/mcp/tools",
      authority: "local:repo",
      kind: "mcp-server",
      localName: "tools",
      file: "/repos/example/.agents/mcp/tools.json",
    },
    {
      id: "local:private/skill/review",
      authority: "local:private",
      kind: "skill",
      localName: "review",
      file: "/home/.cogwork/workspaces/example/skills/review/SKILL.md",
    },
  ],
});

const controlStore = {
  daemonLimits: {
    globalConcurrency: 4,
    perWorkspaceConcurrency: 4,
    dailyBudget: 50,
    revision: 0,
  },
  connections: [],
  harnessSettings: [],
  contributionSettings: [
    {
      contribution: { id: "local:repo/mcp/tools", kind: "mcp-server" },
      scope: ContributionSettingScope.cases.PrivateWorkspaceOverlay.make({ workspace }),
      enabled: true,
    },
  ],
  operationSettings: [],
  pluginInstalls: [],
} satisfies NonNullable<Board["controlStore"]>;

const board: Board = {
  items: new Map(),
  runs: new Map(),
  scheduler: null,
  queue: { queued: [], waiting: [] },
  workspaces: new Map([[workspace, registeredWorkspace]]),
  controlStore,
  plugins: null,
  pluginNotices: [],
  connections: null,
  connectionNotices: [],
  harnesses: null,
};

describe("configurationPicture", () => {
  it("projects registered workspace contributions and their raw setting rows", () => {
    const picture = configurationPicture(board);

    expect(picture.workspaces).toEqual([{ id: workspace, name: "Example", checkoutPath: "/repos/example" }]);
    expect(picture.plugins).toEqual([]);
    expect(picture.contributions).toEqual([
      {
        id: "local:repo/mcp/tools",
        authority: Authority.local({ tree: "repo" }),
        kind: "mcp-server",
        localName: "tools",
        summary: "/repos/example/.agents/mcp/tools.json",
        file: "/repos/example/.agents/mcp/tools.json",
        definedAt: "workspace-input",
        definedIn: workspace,
        load: LoadState.loaded({}),
        rows: [
          {
            scope: { kind: "private-overlay", workspaceId: workspace },
            value: true,
            source: "Control store",
          },
        ],
      },
      {
        id: "local:private/skill/review",
        authority: Authority.local({ tree: "private" }),
        kind: "skill",
        localName: "review",
        summary: "/home/.cogwork/workspaces/example/skills/review/SKILL.md",
        file: "/home/.cogwork/workspaces/example/skills/review/SKILL.md",
        definedAt: "private-overlay",
        definedIn: workspace,
        load: LoadState.loaded({}),
        rows: [],
      },
    ]);
  });

  it("projects each user MCP overlay in its workspace view", () => {
    const other = WorkspaceId.make("other");
    const userServer = LocalContribution.make({
      id: "local:user/mcp/review",
      authority: "local:user",
      kind: "mcp-server",
      localName: "review",
      file: "/home/.agents/mcp/review.json",
    });
    const userSkill = LocalContribution.make({
      id: "local:user/skill/commit",
      authority: "local:user",
      kind: "skill",
      localName: "commit",
      file: "/home/.agents/skills/commit/SKILL.md",
    });
    const sharedRepoServer = {
      id: "local:repo/mcp/tools",
      authority: "local:repo",
      kind: "mcp-server",
      localName: "tools",
    } satisfies Omit<LocalContribution, "file">;
    const projectedWorkspace = (id: WorkspaceId, checkoutPath: string) =>
      WorkspaceState.cases.Registered.make({
        id,
        displayName: id,
        checkoutPath,
        issueTracker: github,
        record: workspaceRecord(id, checkoutPath),
        contributions: [userServer, userSkill, { ...sharedRepoServer, file: `${checkoutPath}/tools.json` }],
      });
    const picture = configurationPicture({
      ...board,
      controlStore: {
        ...controlStore,
        contributionSettings: [workspace, other].map((workspaceId, index) => ({
          contribution: { id: userServer.id, kind: "mcp-server" },
          scope: ContributionSettingScope.cases.PrivateWorkspaceOverlay.make({ workspace: workspaceId }),
          enabled: index === 1,
        })),
      },
      workspaces: new Map([
        [workspace, projectedWorkspace(workspace, "/repos/example")],
        [other, projectedWorkspace(other, "/repos/other")],
      ]),
    });

    const projectedUserServers = picture.contributions.filter(
      (contribution) => contribution.id === userServer.id,
    );
    expect(projectedUserServers.map((contribution) => contribution.definedIn)).toEqual([workspace, other]);
    expect(projectedUserServers.map((contribution) => contribution.rows)).toEqual([
      [
        {
          scope: { kind: "private-overlay", workspaceId: workspace },
          value: false,
          source: "Control store",
        },
      ],
      [
        {
          scope: { kind: "private-overlay", workspaceId: other },
          value: true,
          source: "Control store",
        },
      ],
    ]);
    const projectedUserSkills = picture.contributions.filter(
      (contribution) => contribution.id === userSkill.id,
    );
    expect(projectedUserSkills).toHaveLength(1);
    expect(projectedUserSkills[0]).not.toHaveProperty("definedIn");
    expect(
      picture.contributions
        .filter((contribution) => contribution.id === sharedRepoServer.id)
        .map((contribution) => contribution.definedIn),
    ).toEqual([workspace, other]);
  });

  it("keeps user MCP instances for workspaces without an overlay", () => {
    const other = WorkspaceId.make("other");
    const userServer = LocalContribution.make({
      id: "local:user/mcp/review",
      authority: "local:user",
      kind: "mcp-server",
      localName: "review",
      file: "/home/.agents/mcp/review.json",
    });
    const projectedWorkspace = (id: WorkspaceId) =>
      WorkspaceState.cases.Registered.make({
        id,
        displayName: id,
        checkoutPath: `/repos/${id}`,
        issueTracker: github,
        record: workspaceRecord(id, `/repos/${id}`),
        contributions: [userServer],
      });
    const picture = configurationPicture({
      ...board,
      controlStore: {
        ...controlStore,
        contributionSettings: [
          {
            contribution: { id: userServer.id, kind: "mcp-server" },
            scope: ContributionSettingScope.cases.PrivateWorkspaceOverlay.make({ workspace }),
            enabled: false,
          },
        ],
      },
      workspaces: new Map([
        [workspace, projectedWorkspace(workspace)],
        [other, projectedWorkspace(other)],
      ]),
    });

    expect(
      picture.contributions
        .filter((contribution) => contribution.id === userServer.id)
        .map((contribution) => ({ definedIn: contribution.definedIn, rows: contribution.rows })),
    ).toEqual([
      {
        definedIn: workspace,
        rows: [
          {
            scope: { kind: "private-overlay", workspaceId: workspace },
            value: false,
            source: "Control store",
          },
        ],
      },
      { definedIn: other, rows: [] },
    ]);
  });

  it("keeps a dangling workspace overlay separate from the live user contribution", () => {
    const missing = WorkspaceId.make("missing");
    const userServer = LocalContribution.make({
      id: "local:user/mcp/review",
      authority: "local:user",
      kind: "mcp-server",
      localName: "review",
      file: "/home/.agents/mcp/review.json",
    });
    const state = WorkspaceState.cases.Registered.make({
      id: workspace,
      displayName: "Example",
      checkoutPath: "/repos/example",
      issueTracker: github,
      record: workspaceRecord("Example", "/repos/example"),
      contributions: [userServer],
    });
    const picture = configurationPicture({
      ...board,
      controlStore: {
        ...controlStore,
        contributionSettings: [
          {
            contribution: { id: userServer.id, kind: "mcp-server" },
            scope: ContributionSettingScope.cases.PrivateWorkspaceOverlay.make({ workspace: missing }),
            enabled: false,
            diagnostic: ContributionSettingDiagnostic.make({
              source: "Control store",
              detail: "No loaded MCP server has this identity.",
            }),
          },
        ],
      },
      workspaces: new Map([[workspace, state]]),
    });

    expect(
      picture.contributions.map((contribution) => ({
        id: contribution.id,
        definedIn: contribution.definedIn,
        rows: contribution.rows,
      })),
    ).toEqual([
      { id: userServer.id, definedIn: workspace, rows: [] },
      {
        id: userServer.id,
        definedIn: missing,
        rows: [
          {
            scope: { kind: "private-overlay", workspaceId: missing },
            value: false,
            source: "Control store",
            diagnostic: Diagnostic.dangling({
              source: "Control store",
              detail: "No loaded MCP server has this identity.",
            }),
          },
        ],
      },
    ]);
  });
});
