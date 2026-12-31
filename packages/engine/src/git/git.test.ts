import { assert, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { LogProbe } from "../testing/log-probe";
import { type GitService, withTransitionLogging } from "./git";

const baseGit = {
  fetch: () => Effect.void,
  remoteBranchExists: () => Effect.succeed(false),
  addWorktree: () => Effect.void,
  removeWorktree: () => Effect.void,
  listWorktrees: () => Effect.succeed([]),
  localBranchExists: () => Effect.succeed(false),
  deleteBranch: () => Effect.void,
  fastForward: () => Effect.void,
  divergence: () => Effect.succeed({ ahead: 0, behind: 0 }),
  mergeBase: () => Effect.die("unused"),
  operationInProgress: () => Effect.succeed(null),
  recordedOperation: () => Effect.succeed(null),
  recordOperation: () => Effect.void,
  rebase: () => Effect.void,
  remoteUrl: () => Effect.succeed("git@example.test:acme/repo.git"),
  blockPush: () => Effect.void,
  allowPush: () => Effect.void,
  pushBranch: () => Effect.void,
  forcePushBranch: () => Effect.void,
} satisfies GitService;

it.layer(LogProbe.captureLayer)((it) => {
  it.effect("logs each Git worktree and branch mutation once", () =>
    Effect.gen(function* () {
      const git = withTransitionLogging(baseGit);
      const logs = yield* LogProbe;
      yield* git.addWorktree({
        repoPath: "/repo",
        worktreePath: "/worktrees/feature",
        branch: "feature",
        startPoint: "origin/main",
      });
      yield* git.removeWorktree("/repo", "/worktrees/feature", true);
      yield* git.deleteBranch("/repo", "feature");
      yield* git.fastForward("/worktrees/feature", "origin", "feature");
      yield* git.rebase("/worktrees/feature", "origin", "feature");

      assert.deepStrictEqual(
        (yield* logs.entries).map(({ message }) => message),
        [
          [
            "added Git worktree",
            { worktreePath: "/worktrees/feature", branch: "feature", startPoint: "origin/main" },
          ],
          ["removed Git worktree", { worktreePath: "/worktrees/feature", force: true }],
          ["deleted Git branch", { repoPath: "/repo", branch: "feature" }],
          [
            "fast-forwarded Git branch",
            { worktreePath: "/worktrees/feature", remote: "origin", branch: "feature" },
          ],
          ["rebased Git branch", { worktreePath: "/worktrees/feature", remote: "origin", branch: "feature" }],
        ],
      );
    }),
  );
});
