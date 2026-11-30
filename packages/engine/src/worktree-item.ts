import type { BranchName } from "@cogwork/contracts";
import * as Effect from "effect/Effect";

import type { GitService } from "./git";

export interface ItemWorktreeLocation {
  readonly repoPath: string;
  readonly path: string;
  readonly remote: string;
  readonly baseBranch: string;
  readonly branch: BranchName;
}

const isRegistered = (git: GitService, { repoPath, path }: ItemWorktreeLocation) =>
  git.listWorktrees(repoPath).pipe(Effect.map((entries) => entries.some((entry) => entry.path === path)));

const unpushedCommits = Effect.fn("Worktree.unpushedCommits")(function* (
  git: GitService,
  { repoPath, remote, baseBranch, branch }: ItemWorktreeLocation,
) {
  yield* git.fetch(repoPath, remote).pipe(
    Effect.catchTag("GitError", (error) =>
      Effect.logWarning("failed to refresh remote refs; counting unpushed commits with cached refs", {
        command: error.command,
        message: error.message,
      }),
    ),
  );
  const hasRemoteBranch = yield* git.remoteBranchExists(repoPath, remote, branch);
  const remoteBranch = hasRemoteBranch ? branch : baseBranch;
  const divergence = yield* git.divergence(repoPath, remote, remoteBranch, { branch });
  return divergence.ahead;
});

export const itemWorktree = Effect.fn("Worktree.itemWorktree")(function* (
  git: GitService,
  location: ItemWorktreeLocation,
) {
  if (!(yield* isRegistered(git, location))) return null;
  return { branch: location.branch, unpushedCommits: yield* unpushedCommits(git, location) };
});

export const removeItemWorktree = Effect.fn("Worktree.removeItemWorktree")(function* (
  git: GitService,
  location: ItemWorktreeLocation,
) {
  if (!(yield* isRegistered(git, location))) return;
  yield* git.removeWorktree(location.repoPath, location.path, true);
  yield* git.deleteBranch(location.repoPath, location.branch);
});
