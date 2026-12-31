import * as Effect from "effect/Effect";

import type { GitService } from "./git/git";
import { remoteOf } from "./git/worktree-settings";
import type { RegisteredWorkspace } from "./projects/projector";

export const branchPushes = (git: GitService) => {
  const branchPush = Effect.fn("Worktree.branchPush")(function* (
    workspace: RegisteredWorkspace,
    branch: string,
  ) {
    const repoPath = workspace.config.checkoutPath;
    const remote = remoteOf(workspace.config.worktrees);
    const remoteUrl = yield* git.remoteUrl(repoPath, remote);
    return { repoPath, remote, remoteUrl, branch };
  });

  const pushBranch = Effect.fn("Worktree.pushBranch")(function* (
    workspace: RegisteredWorkspace,
    headBranch: string,
  ) {
    yield* git.pushBranch(yield* branchPush(workspace, headBranch));
  });

  const forcePushBranch = Effect.fn("Worktree.forcePushBranch")(function* (
    workspace: RegisteredWorkspace,
    headBranch: string,
  ) {
    yield* git.forcePushBranch(yield* branchPush(workspace, headBranch));
  });

  const pushBranchIfAhead = Effect.fn("Worktree.pushBranchIfAhead")(function* (
    workspace: RegisteredWorkspace,
    headBranch: string,
  ) {
    const config = workspace.config.worktrees;
    const repoPath = workspace.config.checkoutPath;
    const remote = remoteOf(config);
    const exists = yield* git.remoteBranchExists(repoPath, remote, headBranch);
    if (exists) {
      const divergence = yield* git.divergence(repoPath, remote, headBranch, { branch: headBranch });
      if (divergence.ahead === 0) return false;
    }
    yield* pushBranch(workspace, headBranch);
    return true;
  });

  return { pushBranch, forcePushBranch, pushBranchIfAhead };
};
