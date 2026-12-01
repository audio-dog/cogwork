import { Git, WorktreeFs } from "@cogwork/engine";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import { TestClock } from "effect/testing";

import { gitLayer } from "./platform";
import {
  GitCommands,
  executeFixtureCommand,
  exitedProcess,
  failedTargetedFetchProcess,
  hangingSpawnerLayer,
  hangingWorktreeFsLayer,
  interruptedGitLayer,
  recordedSpawnerLayer,
  shell,
  testLayer,
} from "./platform-fixtures";

describe("real git fixture confinement", { timeout: 30_000 }, () => {
  it.effect("rejects a repository outside the fixture root before running its script", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const fixtureRoot = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-git-fixture-" });
      const outsideRoot = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-git-outside-" });
      const sentinel = path.join(outsideRoot, "escaped");

      yield* executeFixtureCommand(fixtureRoot, "git init -q");
      yield* executeFixtureCommand(outsideRoot, "git init -q");

      const cause = yield* Effect.flip(
        shell(fixtureRoot, outsideRoot, `touch ${sentinel}`).pipe(Effect.sandbox),
      );

      assert.include(Cause.pretty(cause), "outside fixture root");
      assert.isFalse(yield* fs.exists(sentinel));
    }).pipe(Effect.scoped, Effect.provide(testLayer)),
  );
});

describe("subprocess deadlines", () => {
  layer(
    gitLayer.pipe(Layer.provide(Layer.mergeAll(hangingSpawnerLayer, FileSystem.layerNoop({}), Path.layer))),
  )((it) => {
    it.effect("converts a git deadline into GitError", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const fiber = yield* Effect.forkChild(Effect.flip(git.fetch("/repo", "origin")));

        yield* TestClock.adjust("5 minutes");
        const error = yield* Fiber.join(fiber);

        assert.strictEqual(error._tag, "GitError");
        assert.strictEqual(error.command, "git fetch --prune origin");
        assert.strictEqual(error.message, "git fetch --prune origin timed out after 5 minutes");
        assert.strictEqual(error.reason, "timeout");
        assert.isTrue(error.retryable);
      }),
    );

    it.effect("does not treat a remote check timeout as a missing branch", () =>
      Effect.gen(function* () {
        const git = yield* Git.Git;
        const fiber = yield* Effect.forkChild(Effect.flip(git.remoteBranchExists("/repo", "origin", "main")));

        yield* TestClock.adjust("5 minutes");
        const error = yield* Fiber.join(fiber);

        assert.strictEqual(error.reason, "timeout");
      }),
    );
  });

  layer(hangingWorktreeFsLayer)((it) => {
    it.effect("converts a setup command deadline into WorktreeFsError", () =>
      Effect.gen(function* () {
        const fs = yield* WorktreeFs.WorktreeFs;
        const fiber = yield* Effect.forkChild(Effect.flip(fs.runCommand("/repo", "pnpm install")));

        yield* TestClock.adjust("30 minutes");
        const error = yield* Fiber.join(fiber);

        assert.strictEqual(error._tag, "WorktreeFsError");
        assert.strictEqual(error.operation, "pnpm install");
        assert.strictEqual(error.message, "pnpm install timed out after 30 minutes");
      }),
    );
  });

  it.effect("aborts an interrupted rebase", () =>
    Effect.gen(function* () {
      const commands = yield* GitCommands;
      const git = yield* Git.Git;
      const fiber = yield* Effect.forkChild(git.rebase("/repo", "origin", "main"));

      yield* TestClock.adjust("1 minute");
      yield* Fiber.interrupt(fiber);

      assert.deepStrictEqual(yield* Ref.get(commands), ["git rebase origin/main main", "git rebase --abort"]);
    }).pipe(Effect.provide(interruptedGitLayer())),
  );
});

describe("git fetch", () => {
  it.effect("fetches only selected remote branches", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const commands = yield* GitCommands;

      yield* git.fetch("/repo", "origin", { branches: ["main", "707-fix"] });

      assert.deepStrictEqual(yield* Ref.get(commands), [
        "git fetch --no-tags origin +refs/heads/main:refs/remotes/origin/main +refs/heads/707-fix:refs/remotes/origin/707-fix",
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer(() => exitedProcess(0)),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("reports a missing branch when compare-and-swap cleanup loses a race", () => {
    const oldObjectId = "1".repeat(40);
    return Effect.gen(function* () {
      const git = yield* Git.Git;
      const commands = yield* GitCommands;

      const error = yield* Effect.flip(git.fetch("/repo", "origin", { branches: ["main", "707-fix"] }));

      assert.deepStrictEqual(error.missingBranches, ["707-fix"]);
      assert.deepStrictEqual(yield* Ref.get(commands), [
        "git fetch --no-tags origin +refs/heads/main:refs/remotes/origin/main +refs/heads/707-fix:refs/remotes/origin/707-fix",
        "git for-each-ref --format=%(objectname)%09%(refname) refs/remotes/origin/main refs/remotes/origin/707-fix",
        "git ls-remote --heads origin refs/heads/main refs/heads/707-fix",
        `git update-ref -d refs/remotes/origin/707-fix ${oldObjectId}`,
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer((command) => failedTargetedFetchProcess(oldObjectId, command)),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    );
  });

  it.effect("does not update tracking refs when every selected branch exists", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const commands = yield* GitCommands;

      const error = yield* Effect.flip(git.fetch("/repo", "origin", { branches: ["main", "707-fix"] }));

      assert.strictEqual(error.missingBranches, undefined);
      assert.deepStrictEqual(yield* Ref.get(commands), [
        "git fetch --no-tags origin +refs/heads/main:refs/remotes/origin/main +refs/heads/707-fix:refs/remotes/origin/707-fix",
        "git for-each-ref --format=%(objectname)%09%(refname) refs/remotes/origin/main refs/remotes/origin/707-fix",
        "git ls-remote --heads origin refs/heads/main refs/heads/707-fix",
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer((command) =>
                command.startsWith("git fetch")
                  ? exitedProcess(1, "", "fetch failed")
                  : exitedProcess(
                      0,
                      `${"1".repeat(40)}\trefs/heads/main\n${"2".repeat(40)}\trefs/heads/707-fix\n`,
                    ),
              ),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );
});

describe("git configuration scope", () => {
  it.effect("reads remote URLs only from the checkout configuration", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;

      assert.strictEqual(yield* git.remoteUrl("/repo", "origin"), "git@github.com:acme/repo.git");
      assert.deepStrictEqual(yield* Ref.get(yield* GitCommands), [
        "git config --local --get remote.origin.url",
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer(() => exitedProcess(0, "git@github.com:acme/repo.git\n")),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );
});

describe("git divergence", () => {
  it.effect("compares a remote head with a remote base from the repository checkout", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;

      assert.deepStrictEqual(
        yield* git.divergence("/repo", "origin", "main", {
          branch: "696-fix-the-gate",
          remote: "origin",
        }),
        { ahead: 2, behind: 1 },
      );
      assert.deepStrictEqual(yield* Ref.get(yield* GitCommands), [
        "git rev-list --left-right --count origin/main...origin/696-fix-the-gate",
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer(() => exitedProcess(0, "1\t2\n")),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );
});
