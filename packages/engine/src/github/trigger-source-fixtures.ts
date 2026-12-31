import {
  GitHubIssueFieldId,
  IssueTrackerType,
  SourceControlType,
  WorkflowCatalogKey,
  WorkflowId,
  WorkflowNodeId,
  WorkItemId,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import type { RegisteredWorkspace, RegistryState } from "../projector";
import { emptyService, type SourceControlProviderService } from "../source-control";
import { trackerTriggerSourceOf } from "../triggers/tracker-trigger-source";
import {
  type ConditionState,
  isConditionState,
  type TriggerEvent,
  type TriggerSubscription,
} from "../triggers/trigger-source";
import type { WorkflowArtifactStoreService } from "../workflow-artifact-store";
import {
  GitHubClient,
  type GitHubClientService,
  type GitHubRepoRef,
  type RawPull,
  type RawPullDetail,
} from "./client";
import { issueReadsOf } from "./host";

export const issueHasLabelKey = WorkflowCatalogKey.make("github.issue-has-label");
export const newIssueCommentKey = WorkflowCatalogKey.make("github.new-comment-from-person");
export const githubTrackerInstance = (
  client: GitHubClientService,
  registry: Effect.Effect<RegistryState>,
  artifacts: WorkflowArtifactStoreService | null = null,
  openPullRequests: SourceControlProviderService["openPullRequests"] = emptyService.openPullRequests,
) => trackerTriggerSourceOf("github", issueReadsOf(client), openPullRequests, registry, artifacts);

export const workspaceId = WorkspaceId.make("github-workspace");
export const workspace: RegisteredWorkspace = {
  source: "test",
  repository: "acme/example",
  contributions: [],
  config: WorkspaceConfig.make({
    id: workspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/example",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    linearHistory: false,
  }),
};
export const registryState = { workspaces: [workspace], failures: [] };
const botWorkspace: RegisteredWorkspace = {
  ...workspace,
  config: WorkspaceConfig.make({
    id: workspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/example",
    issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
    sourceControl: {
      type: SourceControlType.make("github"),
      connectionId: "unbound",
      botAllowlist: ["maintainer"],
    },
    linearHistory: false,
  }),
};
export const botRegistryState = { workspaces: [botWorkspace], failures: [] };
export const prioritizedWorkspace: RegisteredWorkspace = {
  ...workspace,
  config: WorkspaceConfig.make({
    id: workspaceId,
    displayName: "Test workspace",
    checkoutPath: "/repos/example",
    issueTracker: {
      type: IssueTrackerType.make("github"),
      connectionId: "unbound",
      priority: { field: GitHubIssueFieldId.make(42) },
    },
    linearHistory: false,
  }),
};
export const priorityFieldId = GitHubIssueFieldId.make(42);
export const workflow = WorkflowId.make("coding");
const operation = WorkflowNodeId.make("follow-up");
export const reviewTrigger = WorkflowNodeId.make("review");
export const issueNotBlockedKey = WorkflowCatalogKey.make("github.issue-not-blocked");
export const firstIssueId = WorkItemId.make("#1");
export const secondIssueId = WorkItemId.make("#2");
export const thirdIssueId = WorkItemId.make("#3");
export const subscription = (
  entry: string,
  trigger: string,
  parameters: TriggerSubscription["parameters"] = [],
  since = 1_000,
): TriggerSubscription => ({
  workflow,
  trigger: WorkflowNodeId.make(trigger),
  operation,
  entry: WorkflowCatalogKey.make(entry),
  parameters,
  filters: [],
  workspaces: [workspaceId],
  catchUp: { since },
});

export const issue = (number: number, isPullRequest = false) => ({
  nodeId: `issue-${number}`,
  number,
  title: `Issue ${number}`,
  url: `https://github.com/acme/example/issues/${number}`,
  labels: ["needs-triage"],
  assignees: ["maintainer"],
  isPullRequest,
  openBlockers: 0,
  body: "Body",
  state: "open" as const,
  createdAtMillis: number,
  updatedAtMillis: number + 3_000,
});

export const collaboratorPermission = (_target: GitHubRepoRef, login: string) =>
  Effect.succeed(login === "maintainer" ? "write" : "read");

export const labelEvents: GitHubClientService["listIssueEvents"] = (_target, number) =>
  Effect.succeed([
    {
      id: number,
      event: "labeled",
      labelName: "needs-triage",
      actorLogin: "maintainer",
      createdAtMillis: number,
    },
  ]);

export const issueReads = {
  authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
  collaboratorPermission,
  readIssue: (_target: GitHubRepoRef, number: number) => Effect.succeed(issue(number)),
  listTriggerComments: () => Effect.succeed([]),
  listOpenBlockers: () => Effect.succeed([]),
  listBlockedIssues: () => Effect.succeed([]),
} satisfies Partial<GitHubClientService>;

export const trustedPull: RawPull = {
  number: 10,
  url: "https://github.com/acme/example/pull/10",
  authorLogin: "maintainer",
  authorAssociation: "MEMBER",
  draft: false,
  headSha: "head-sha",
  baseSha: "base-sha",
  baseRef: "main",
  headRef: "7-work",
  headRepository: "acme/example",
  closingIssueNumbers: [7],
  updatedAtMillis: 3_000,
};

const pulls: Array<RawPull> = [
  {
    number: 11,
    url: "https://github.com/acme/example/pull/11",
    authorLogin: "outside-user",
    authorAssociation: "NONE",
    draft: false,
    headSha: "outside-sha",
    baseSha: "base-sha",
    headRef: "99-work",
    headRepository: "outside/fork",
    closingIssueNumbers: [99],
    updatedAtMillis: 2_900,
  },
  trustedPull,
];

export const pullDetail = (
  number: number,
  mergeableState: string,
  overrides: Partial<RawPullDetail> = {},
): RawPullDetail => ({
  ...trustedPull,
  number,
  baseSha: trustedPull.baseSha,
  baseRef: trustedPull.baseRef,
  title: `Pull request ${number}`,
  body: "Pull request description",
  mergeableState,
  state: "open",
  merged: false,
  ...overrides,
});

export const steadyBranchTip = () => Effect.succeed("base-tip");

export const pullClientLayer = (overrides: Partial<GitHubClientService> = {}) =>
  Layer.mock(GitHubClient, {
    authenticatedLogin: () => Effect.succeed("cogwork[bot]"),
    collaboratorPermission,
    listPulls: () => Effect.succeed([...pulls]),
    branchTip: steadyBranchTip,
    listCheckRuns: () =>
      Effect.succeed([
        {
          name: "test",
          status: "completed",
          conclusion: "failure",
          startedAtMillis: 2_500,
          detailsUrl: "https://github.com/acme/example/actions/runs/1",
          outputTitle: "1 test failed",
          outputSummary: "expected 1 to equal 2",
        },
      ]),
    getPull: (_target, number) => Effect.succeed(pullDetail(number, "dirty")),
    listPullFiles: () =>
      Effect.succeed([
        {
          path: "src/index.ts",
          status: "modified",
          additions: 3,
          deletions: 1,
          changes: 4,
          patch: "+secret patch",
        },
      ]),
    listTriggerComments: () => Effect.succeed([]),
    listReviewComments: () => Effect.succeed([]),
    listReviews: () =>
      Effect.succeed([
        {
          id: 88,
          authorLogin: "maintainer",
          authorAssociation: "MEMBER",
          authorType: "User",
          state: "COMMENTED",
          body: "Review body",
          submittedAtMillis: 2_800,
        },
      ]),
    ...overrides,
  });

export const conditionsOf = (reports: Iterable<ConditionState | TriggerEvent>) =>
  [...reports].flatMap((report) =>
    isConditionState(report)
      ? [report.conditions.map(({ revision, atMillis }) => [revision, atMillis] as const)]
      : [],
  );
