import * as Effect from "effect/Effect";

import type { RegisteredWorkspace } from "../projector";
import type { OpenPullRequest } from "../source-control";
import type { GitHubClientService, GitHubRepoRef, RawPull } from "./client";
import { sourceControlTargetFor } from "./source-control-target";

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
