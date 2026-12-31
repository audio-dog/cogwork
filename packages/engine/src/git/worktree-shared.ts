import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { commitsAheadOfRemote, type ItemWorktreeLocation } from "../worktree-item";
import type { GitService, WorktreeEntry } from "./git";
import type { EnsuredWorktree } from "./worktree";
import { branchInProjectFolder, busyWorktree } from "./worktree-diagnostics";

export const sharedWorktree = Effect.fn("Worktree.sharedWorktree")(function* (
  git: GitService,
  location: ItemWorktreeLocation,
  entries: ReadonlyArray<WorktreeEntry>,
) {
  const { branch } = location;
  const holder = entries.find((entry) => entry.branch === branch && entry.path !== location.path);
  if (holder === undefined) return Option.none<EnsuredWorktree>();
  const { path } = holder;
  // Git lists the main worktree first.
  const projectFolders = [entries[0]?.path, location.repoPath];
  if (projectFolders.includes(path)) return yield* branchInProjectFolder(branch, path);
  const operation = yield* git.operationInProgress(path);
  if (operation !== null) return yield* busyWorktree(branch, path, `a ${operation.operation} in progress`);
  const unpushed = yield* commitsAheadOfRemote(git, location);
  if (unpushed > 0) return yield* busyWorktree(branch, path, `commits that are not pushed (${unpushed})`);
  return Option.some({ branch, path, created: false, shared: true, operationInProgress: null });
});
