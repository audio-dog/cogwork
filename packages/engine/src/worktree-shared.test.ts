import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { GitError } from "./git";
import { item, LayeredWorktree, WorktreeRecorder, workspaceWith, worktreeLayer } from "./worktree-fixtures";
import { branchName } from "./worktree-naming";

const branch = branchName(item);
const holderPath = "/elsewhere/feature";
const heldElsewhere = [
  { path: "/repo", branch: "main" },
  { path: holderPath, branch },
];

const ensureThenRelease = Effect.fn("test.ensureThenRelease")(function* () {
  const manager = yield* LayeredWorktree;
  return yield* manager.ensure(workspaceWith({ setup: ["pnpm install"] }), item, { pushOwner: "engine" });
}, Effect.scoped);

const writes = Effect.fn("test.writes")(function* () {
  const recorder = yield* WorktreeRecorder;
  return {
    added: yield* Ref.get(recorder.added),
    removed: yield* Ref.get(recorder.removed),
    fastForwarded: yield* Ref.get(recorder.fastForwarded),
    rebased: yield* Ref.get(recorder.rebased),
    commands: yield* Ref.get(recorder.commands),
    blockedPushes: yield* Ref.get(recorder.blockedPushes),
    allowedPushes: yield* Ref.get(recorder.allowedPushes),
    recordedOperations: yield* Ref.get(recorder.recordedOperations),
  };
});

const noWrites = {
  added: [],
  removed: [],
  fastForwarded: [],
  rebased: [],
  commands: [],
  blockedPushes: [],
  allowedPushes: [],
  recordedOperations: [],
};

describe("Worktree.ensure for a branch that another worktree holds", () => {
  it.effect("gives that worktree and changes nothing in it", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* ensureThenRelease(), {
        branch,
        path: holderPath,
        created: false,
        shared: true,
        operationInProgress: null,
      });
      assert.deepStrictEqual(yield* writes(), noWrites);
    }).pipe(
      Effect.provide(
        worktreeLayer({
          worktrees: heldElsewhere,
          remoteBranches: [branch],
          divergence: { ahead: 0, behind: 5 },
        }),
      ),
    ),
  );

  it.effect.each([
    {
      name: "a merge is in progress in it",
      state: {
        operation: { operation: "merge", identity: "5eed0001", head: "4ead0001", unmergedPaths: [] },
      } as const,
      reason: "a merge in progress",
    },
    {
      name: "it has commits that are not pushed",
      state: { remoteBranches: [branch], divergence: { ahead: 2, behind: 0 } },
      reason: "commits that are not pushed (2)",
    },
  ])("fails with a retry while $name", ({ state, reason }) =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(ensureThenRelease());

      assert.instanceOf(failure, GitError);
      assert.isTrue(failure.retryable);
      assert.include(failure.message, `the worktree ${holderPath}, which has ${reason}`);
      assert.deepStrictEqual(yield* writes(), noWrites);
    }).pipe(Effect.provide(worktreeLayer({ worktrees: heldElsewhere, ...state }))),
  );

  it.effect.each([
    { name: "the main worktree", path: "/real/repo", worktrees: [{ path: "/real/repo", branch }] },
    {
      name: "a linked worktree that is the Project folder",
      path: "/repo",
      worktrees: [
        { path: "/main", branch: "main" },
        { path: "/repo", branch },
      ],
    },
  ])("refuses $name without a retry", ({ path, worktrees }) =>
    Effect.gen(function* () {
      const failure = yield* Effect.flip(ensureThenRelease());

      assert.instanceOf(failure, GitError);
      assert.isFalse(failure.retryable);
      assert.include(failure.message, `${branch} is checked out in the Project folder ${path}`);
      assert.deepStrictEqual(yield* writes(), noWrites);
    }).pipe(Effect.provide(worktreeLayer({ worktrees }))),
  );
});
