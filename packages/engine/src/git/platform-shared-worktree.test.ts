import { BranchName, IssueTrackerType, WorkspaceConfig, WorkspaceId } from "@cogwork/contracts";
import { assert, describe, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import { conflictedFixture, fixture, revision, shell, testLayer } from "./platform-fixtures";
import * as Worktree from "./worktree";
import * as WorktreeFs from "./worktree-fs";

const ensureBranch = Effect.fn("test.ensureBranch")(function* (checkoutPath: string, branch: string) {
  const manager = yield* Worktree.WorktreeManager;
  const workspace = {
    source: checkoutPath,
    contributions: [],
    config: WorkspaceConfig.make({
      id: WorkspaceId.make("demo"),
      displayName: "demo",
      checkoutPath,
      issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
      linearHistory: false,
    }),
  };
  return yield* manager.ensure(workspace, { id: "#1", title: "" }, { branch: BranchName.make(branch) });
});

describe.concurrent("a branch that another worktree holds, in a real repository", { timeout: 30_000 }, () => {
  layer(
    Worktree.managerLayer.pipe(
      Layer.provide(Layer.mock(WorktreeFs.WorktreeFs, { stat: () => Effect.succeed(null) })),
      Layer.provideMerge(testLayer),
    ),
  )((it) => {
    it.effect("gives that worktree and keeps the changes in it", () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem;
        const { root, checkout, worktree, branch } = yield* fixture("fix/shared");
        yield* shell(root, worktree, "echo mine > work.txt");
        const head = yield* revision(worktree, "HEAD");

        const ensured = yield* ensureBranch(checkout, branch).pipe(Effect.scoped);

        assert.deepStrictEqual(
          { path: ensured.path, shared: ensured.shared },
          { path: yield* fs.realPath(worktree), shared: true },
        );
        assert.strictEqual(yield* fs.readFileString(`${worktree}/work.txt`), "mine\n");
        assert.strictEqual(yield* revision(worktree, "HEAD"), head);
      }).pipe(Effect.scoped),
    );

    it.effect("refuses that worktree while it has a commit that is not pushed", () =>
      Effect.gen(function* () {
        const { root, checkout, worktree, branch } = yield* fixture("fix/not-pushed");
        yield* shell(root, worktree, "echo mine > work.txt && git commit -qam mine");

        const failure = yield* Effect.flip(ensureBranch(checkout, branch));

        assert.include(failure.message, "commits that are not pushed (1)");
      }).pipe(Effect.scoped),
    );

    it.effect("names a rebase as the possible cause while one is in progress there", () =>
      Effect.gen(function* () {
        const { root, checkout, worktree, branch } = yield* conflictedFixture("fix/rebasing");
        yield* shell(
          root,
          worktree,
          `git rebase origin/${branch} >/dev/null 2>&1 || test -d "$(git rev-parse --git-path rebase-merge)"`,
        );

        const failure = yield* Effect.flip(ensureBranch(checkout, branch));

        assert.include(failure.message, `Another worktree uses branch ${branch}, and a rebase or a bisect`);
      }).pipe(Effect.scoped),
    );
  });
});
