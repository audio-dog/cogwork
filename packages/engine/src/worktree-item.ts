import type { BranchName } from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { GitService } from "./git/git";

export interface ItemWorktreeLocation {
  readonly repoPath: string;
  readonly path: string;
  readonly remote: string;
  readonly baseBranch: string;
  readonly branch: BranchName;
}

export const commitsAheadOfRemote = Effect.fn("Worktree.commitsAheadOfRemote")(function* (
  git: GitService,
  { repoPath, remote, baseBranch, branch }: ItemWorktreeLocation,
) {
  const hasRemoteBranch = yield* git.remoteBranchExists(repoPath, remote, branch);
  const remoteBranch = hasRemoteBranch ? branch : baseBranch;
  const divergence = yield* git.divergence(repoPath, remote, remoteBranch, { branch });
  return divergence.ahead;
});

const unpushedCommits = Effect.fn("Worktree.unpushedCommits")(function* (
  git: GitService,
  location: ItemWorktreeLocation,
) {
  const { repoPath, remote } = location;
  yield* git.fetch(repoPath, remote).pipe(
    Effect.catchTag("GitError", (error) =>
      Effect.logWarning("failed to refresh remote refs; counting unpushed commits with cached refs", {
        command: error.command,
        message: error.message,
      }),
    ),
  );
  return yield* commitsAheadOfRemote(git, location);
});

export const itemBranch = Effect.fn("Worktree.itemBranch")(function* (
  git: GitService,
  location: ItemWorktreeLocation,
) {
  const exists = yield* git.localBranchExists(location.repoPath, location.branch);
  return exists ? { branch: location.branch, unpushedCommits: yield* unpushedCommits(git, location) } : null;
});

export const removeItemWorktree = Effect.fn("Worktree.removeItemWorktree")(function* (
  git: GitService,
  { repoPath, path, branch }: ItemWorktreeLocation,
) {
  const entries = yield* git.listWorktrees(repoPath);
  if (entries.some((entry) => entry.path === path)) yield* git.removeWorktree(repoPath, path, true);
  if (yield* git.localBranchExists(repoPath, branch)) yield* git.deleteBranch(repoPath, branch);
});
