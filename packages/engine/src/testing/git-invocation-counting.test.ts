import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { Git, type GitService } from "../git/git";
import { countingLayer, GitInvocationCounter } from "./git-invocation-counting";

const baseGitLayer = Layer.succeed(Git, {
  fetch: () => Effect.void,
  remoteBranchExists: () => Effect.succeed(false),
  addWorktree: () => Effect.void,
  removeWorktree: () => Effect.void,
  listWorktrees: () => Effect.succeed([]),
  localBranchExists: () => Effect.succeed(false),
  deleteBranch: () => Effect.void,
  fastForward: () => Effect.void,
  divergence: () => Effect.succeed({ ahead: 0, behind: 0 }),
  mergeBase: () => Effect.succeed("abc123"),
  operationInProgress: () => Effect.succeed(null),
  recordedOperation: () => Effect.succeed(null),
  recordOperation: () => Effect.void,
  rebase: () => Effect.void,
  remoteUrl: () => Effect.succeed("file:///repo.git"),
  blockPush: () => Effect.void,
  allowPush: () => Effect.void,
  pushBranch: () => Effect.void,
  forcePushBranch: () => Effect.void,
} satisfies GitService);

layer(countingLayer.pipe(Layer.provide(baseGitLayer)))((it) => {
  it.effect("counts Git invocations by operation and resets them", () =>
    Effect.gen(function* () {
      const git = yield* Git;
      const counter = yield* GitInvocationCounter;

      yield* git.fetch("/repo", "origin");
      yield* git.fetch("/repo", "origin");
      yield* git.remoteBranchExists("/repo", "origin", "branch");
      yield* git.addWorktree({
        repoPath: "/repo",
        worktreePath: "/worktree",
        branch: "branch",
        startPoint: "origin/main",
      });
      yield* git.removeWorktree("/repo", "/worktree", true);
      yield* git.listWorktrees("/repo");
      yield* git.localBranchExists("/repo", "branch");
      yield* git.deleteBranch("/repo", "branch");
      yield* git.fastForward("/worktree", "origin", "branch");
      yield* git.divergence("/worktree", "origin", "branch");
      yield* git.mergeBase("/repo", "origin", "main", "branch");
      yield* git.operationInProgress("/worktree");
      yield* git.recordedOperation("/worktree");
      yield* git.recordOperation("/worktree", null);
      yield* git.rebase("/worktree", "origin", "branch");
      yield* git.remoteUrl("/repo", "origin");
      yield* git.blockPush("/worktree", "origin");
      yield* git.allowPush("/worktree", "origin");
      yield* git.pushBranch({
        repoPath: "/repo",
        remote: "origin",
        remoteUrl: "file:///repo.git",
        branch: "branch",
      });

      assert.deepStrictEqual(yield* counter.read, {
        fetch: 2,
        remoteBranchExists: 1,
        addWorktree: 1,
        removeWorktree: 1,
        listWorktrees: 1,
        localBranchExists: 1,
        deleteBranch: 1,
        fastForward: 1,
        divergence: 1,
        mergeBase: 1,
        operationInProgress: 1,
        recordedOperation: 1,
        recordOperation: 1,
        rebase: 1,
        remoteUrl: 1,
        blockPush: 1,
        allowPush: 1,
        pushBranch: 1,
        forcePushBranch: 0,
      });

      yield* counter.reset;

      assert.deepStrictEqual(yield* counter.read, {
        fetch: 0,
        remoteBranchExists: 0,
        addWorktree: 0,
        removeWorktree: 0,
        listWorktrees: 0,
        localBranchExists: 0,
        deleteBranch: 0,
        fastForward: 0,
        divergence: 0,
        mergeBase: 0,
        operationInProgress: 0,
        recordedOperation: 0,
        recordOperation: 0,
        rebase: 0,
        remoteUrl: 0,
        blockPush: 0,
        allowPush: 0,
        pushBranch: 0,
        forcePushBranch: 0,
      });
    }),
  );
});
