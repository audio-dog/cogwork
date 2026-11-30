import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import * as Worktree from "./worktree";
import {
  decodeBranchName,
  fakeFs,
  fakeGit,
  makeRecorder,
  provide,
  workspaceWith,
  worktreePath,
} from "./worktree-fixtures";

const itemBranch = decodeBranchName("13-worktree-lifecycle");
const itemEntry = { path: worktreePath(itemBranch), branch: itemBranch };

const managerWith = Effect.fn("test.managerWith")(function* (options: Parameters<typeof fakeGit>[1]) {
  const recorder = yield* makeRecorder();
  const manager = yield* Effect.provide(
    Worktree.make,
    provide(fakeGit(recorder, options), fakeFs(recorder, {})),
  );
  return { recorder, manager };
});

describe("Worktree.remove", () => {
  it.effect("force-removes a safe branch", () =>
    Effect.gen(function* () {
      const recorder = yield* makeRecorder();
      const manager = yield* Effect.provide(
        Worktree.make,
        provide(fakeGit(recorder, {}), fakeFs(recorder, {})),
      );
      yield* manager.remove(workspaceWith(), "13-worktree-lifecycle");
      const removed = yield* Ref.get(recorder.removed);
      assert.deepStrictEqual(removed, [{ path: "/repo.worktrees/13-worktree-lifecycle", force: true }]);
    }),
  );

  it.effect("refuses an unsafe branch and never calls git", () =>
    Effect.gen(function* () {
      const recorder = yield* makeRecorder();
      const manager = yield* Effect.provide(
        Worktree.make,
        provide(fakeGit(recorder, {}), fakeFs(recorder, {})),
      );
      yield* Effect.flip(manager.remove(workspaceWith(), "../../escape"));
      const removed = yield* Ref.get(recorder.removed);
      assert.deepStrictEqual(removed, []);
    }),
  );
});

describe("Worktree.removeItemWorktree", () => {
  it.effect("force-removes the item's worktree, then deletes its local branch", () =>
    Effect.gen(function* () {
      const { recorder, manager } = yield* managerWith({ worktrees: [itemEntry] });

      yield* manager.removeItemWorktree(workspaceWith(), itemBranch);

      assert.deepStrictEqual(yield* Ref.get(recorder.removed), [{ path: itemEntry.path, force: true }]);
      assert.deepStrictEqual(yield* Ref.get(recorder.deletedBranches), [itemBranch]);
    }),
  );

  it.effect("passes with no Git change when the item has no worktree", () =>
    Effect.gen(function* () {
      const { recorder, manager } = yield* managerWith({});

      yield* manager.removeItemWorktree(workspaceWith(), itemBranch);

      assert.deepStrictEqual(yield* Ref.get(recorder.removed), []);
      assert.deepStrictEqual(yield* Ref.get(recorder.deletedBranches), []);
    }),
  );
});

describe("Worktree.itemWorktree", () => {
  it.effect.each([
    { remoteBranches: [itemBranch], measuredAgainst: itemBranch, unpushedCommits: 2 },
    { remoteBranches: [], measuredAgainst: "main", unpushedCommits: 5 },
  ])(
    "counts the commits not pushed against $measuredAgainst on the remote",
    ({ remoteBranches, measuredAgainst, unpushedCommits }) =>
      Effect.gen(function* () {
        const { recorder, manager } = yield* managerWith({
          worktrees: [itemEntry],
          remoteBranches,
          divergenceByBase: { [itemBranch]: { ahead: 2, behind: 1 }, main: { ahead: 5, behind: 3 } },
        });

        assert.deepStrictEqual(yield* manager.itemWorktree(workspaceWith(), itemBranch), {
          branch: itemBranch,
          unpushedCommits,
        });
        assert.deepStrictEqual(
          (yield* Ref.get(recorder.divergenceChecks)).map(({ branch, head }) => ({ branch, head })),
          [{ branch: measuredAgainst, head: { branch: itemBranch } }],
        );
      }),
  );

  it.effect("reads no worktree when the item has none", () =>
    Effect.gen(function* () {
      const { manager } = yield* managerWith({});

      assert.isNull(yield* manager.itemWorktree(workspaceWith(), itemBranch));
    }),
  );
});
