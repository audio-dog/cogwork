import * as Effect from "effect/Effect";

import { IssueTrackerError } from "../issue-tracker";
import type { RegisteredWorkspace } from "../projector";
import type { OpenPullRequest } from "../source-control";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import { sourceControlTarget, sourceControlTargetFor } from "./source-control-target";

export const sameRepositoryHead = (target: GitHubRepoRef, pull: RawPull) =>
  pull.headRepository?.toLowerCase() === `${target.owner}/${target.name}`.toLowerCase();

export const baseBranchOf = (workspace: RegisteredWorkspace, pull: RawPull) =>
  pull.baseRef ?? workspace.config.worktrees?.baseBranch ?? "main";

export const openPullRequestsOf = (client: GitHubClientService) =>
  Effect.fn("github.openPullRequests")(function* (workspace: RegisteredWorkspace) {
    const target = sourceControlTargetFor(workspace);
    if (!target) return [];
    const pulls = yield* client.listPulls(target);
    return pulls.map((pull): OpenPullRequest => ({
      number: pull.number,
      headBranch: pull.headRef,
      baseBranch: baseBranchOf(workspace, pull),
      draft: pull.draft,
      author: pull.authorLogin,
      closingIssueNumbers: pull.closingIssueNumbers,
      sameRepositoryHead: sameRepositoryHead(target, pull),
      stack: pull.stack ?? null,
    }));
  });

const belowIsNotTop = (below: number) =>
  new IssueTrackerError({
    reason: "unavailable",
    retryable: false,
    writeMayHaveCommitted: false,
    message: `Pull request #${below} is not the top of its stack, and GitHub adds only above the top`,
  });

export const stackPullRequestOf = (client: GitHubClientService) =>
  Effect.fn("github.stackPullRequest")(function* (
    workspace: RegisteredWorkspace,
    below: number,
    pullRequest: number,
  ) {
    const target = yield* sourceControlTarget(workspace);
    const pulls = yield* client.listPulls(target);
    const stackOf = (number: number) => pulls.find((pull) => pull.number === number)?.stack;
    const lower = stackOf(below);
    if (!lower) return yield* client.createStack(target, [below, pullRequest]);
    const upper = stackOf(pullRequest);
    const alreadyAbove = upper?.number === lower.number && upper.position === lower.position + 1;
    if (alreadyAbove) return lower.number;
    if (lower.position !== lower.size) return yield* belowIsNotTop(below);
    return yield* client.addToStack(target, lower.number, [pullRequest]);
  });
