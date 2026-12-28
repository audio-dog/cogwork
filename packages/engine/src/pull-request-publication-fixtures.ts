import { BranchName, type StackedOn, WorkItemId, WorkItemRef } from "@cogwork/contracts";

import { workspaceWith } from "./git/worktree-fixtures";
import type {
  OpenPullRequest,
  PullRequestStack,
  PullRequestState,
  ResolvedPullRequest,
} from "./source-control";

export const workspace = workspaceWith();
export const runBranch = "1445-publish-pull-request";
export const issue = WorkItemRef.cases.Issue.make({
  workspace: workspace.config.id,
  id: WorkItemId.make("#1445"),
});
export const openPullRequest: ResolvedPullRequest = {
  number: 1490,
  url: "https://github.com/owner/repo/pull/1490",
  headBranch: runBranch,
  baseBranch: "main",
};
export const belowBranch = "1400-below";
export const stackedOnBelow: StackedOn = {
  pullRequest: 1400,
  headBranch: BranchName.make(belowBranch),
  stack: null,
};
export const openBelow: PullRequestState = { state: "open", headBranch: belowBranch, baseBranch: "main" };
export const mergedBelow: PullRequestState = {
  state: "merged",
  headBranch: belowBranch,
  baseBranch: "1399-lower",
  mergeCommit: "abc123",
  mergedAtMillis: 1_000,
};

export const openPullRequestIn = (
  number: number,
  headBranch: string,
  stack: PullRequestStack | null,
  baseBranch = "main",
): OpenPullRequest => ({
  number,
  headBranch,
  baseBranch,
  draft: false,
  author: "cogwork",
  byConnectedAccount: true,
  trustedAuthor: true,
  closingIssueNumbers: [],
  sameRepositoryHead: true,
  stack,
});
