import { ContextFs, Git, WorktreeFs } from "@cogwork/engine";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { contextFsLayer, gitLayer, worktreeFsLayer } from "./platform";
import {
  GitCommands,
  GitLogProbe,
  debrisInspectionFailureLayer,
  denied,
  exitedProcess,
  gitLayerWithSpawner,
  hangingSpawnerLayer,
  processHandle,
  recordedSpawnerLayer,
  setupCommandFailures,
  setupEnvironmentLayer,
  setupFailureLayer,
  worktreeFsTestLayer,
} from "./platform-fixtures";

describe("worktree setup commands", () => {
  it.layer(setupEnvironmentLayer)((it) => {
    it.effect("marks the command as CI while retaining the host environment", () =>
      Effect.gen(function* () {
        const fs = yield* WorktreeFs.WorktreeFs;
        yield* fs.runCommand("/repo", "pnpm install");
      }),
    );
  });

  layer(setupFailureLayer)((it) => {
    it.effect.each(setupCommandFailures)(
      "reports $expectedMessage when $command fails",
      ({ command, expectedMessage }) =>
        Effect.gen(function* () {
          const fs = yield* WorktreeFs.WorktreeFs;
          const error = yield* Effect.flip(fs.runCommand("/repo", command));

          assert.strictEqual(error.message, expectedMessage);
        }),
    );
  });
});

describe("worktree debris removal", () => {
  it.effect("removes a target containing only setup debris", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-debris-" });
      const target = path.join(root, "worktree");
      const store = path.join(target, ".pnpm-store");
      yield* fs.makeDirectory(store, { recursive: true });
      yield* fs.writeFileString(path.join(store, "cache"), "residue");

      assert.isTrue(yield* worktreeFs.removeDebris(root, target));
      assert.isFalse(yield* fs.exists(target));
      assert.deepStrictEqual(yield* fs.readDirectory(root), []);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("removes a regular file left at the target path", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-file-debris-" });
      const target = path.join(root, "worktree");
      yield* fs.writeFileString(target, "residue");

      assert.isTrue(yield* worktreeFs.removeDebris(root, target));
      assert.isFalse(yield* fs.exists(target));
      assert.deepStrictEqual(yield* fs.readDirectory(root), []);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("restores a target when a git entry appears before removal", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-detached-" });
      const target = path.join(root, "worktree");
      yield* fs.makeDirectory(target, { recursive: true });
      yield* fs.writeFileString(path.join(target, ".git"), "gitdir: elsewhere");

      assert.isFalse(yield* worktreeFs.removeDebris(root, target));
      assert.isTrue(yield* fs.exists(path.join(target, ".git")));
      assert.deepStrictEqual(yield* fs.readDirectory(root), ["worktree"]);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("restores a target when quarantine inspection fails", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-inspection-" });
      const target = path.join(root, "worktree");
      yield* fs.makeDirectory(target);
      yield* fs.writeFileString(path.join(target, "keep"), "user data");

      yield* Effect.flip(worktreeFs.removeDebris(root, target));

      assert.isTrue(yield* fs.exists(path.join(target, "keep")));
      assert.deepStrictEqual(yield* fs.readDirectory(root), ["worktree"]);
    }).pipe(Effect.scoped, Effect.provide(debrisInspectionFailureLayer)),
  );

  it.effect("refuses debris reached through a symlink outside the worktree root", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-root-" });
      const outside = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-outside-" });
      const target = path.join(outside, "victim");
      yield* fs.makeDirectory(target);
      yield* fs.writeFileString(path.join(target, "keep"), "user data");
      yield* fs.symlink(outside, path.join(root, "escaped"));

      const error = yield* Effect.flip(worktreeFs.removeDebris(root, path.join(root, "escaped", "victim")));

      assert.isFalse(error.retryable);
      assert.isTrue(yield* fs.exists(path.join(target, "keep")));
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );
});

describe("platform read failures", () => {
  it.effect("keeps a stat permission failure typed", () =>
    Effect.gen(function* () {
      const fs = yield* WorktreeFs.WorktreeFs;
      const error = yield* Effect.flip(fs.stat("/private/repo"));

      assert.strictEqual(error._tag, "WorktreeFsError");
      assert.strictEqual(error.operation, "stat /private/repo");
    }).pipe(
      Effect.provide(
        worktreeFsLayer.pipe(
          Layer.provide(
            Layer.mergeAll(
              hangingSpawnerLayer,
              FileSystem.layerNoop({ stat: (target) => Effect.fail(denied("stat", target)) }),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("keeps a file-read permission failure typed", () =>
    Effect.gen(function* () {
      const fs = yield* ContextFs.ContextFs;
      const error = yield* Effect.flip(fs.readFile("/private/AGENTS.md"));

      assert.strictEqual(error._tag, "ContextFsError");
      assert.strictEqual(error.operation, "read /private/AGENTS.md");
    }).pipe(
      Effect.provide(
        contextFsLayer.pipe(
          Layer.provide(
            Layer.mergeAll(
              FileSystem.layerNoop({
                readFileString: (target) => Effect.fail(denied("readFileString", target)),
              }),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("keeps an existence-check permission failure typed", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const error = yield* Effect.flip(git.operationInProgress("/private/repo"));

      assert.strictEqual(error._tag, "GitError");
      assert.strictEqual(error.command, "git rev-parse --git-path MERGE_HEAD");
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provide(
            Layer.mergeAll(
              Layer.succeed(
                ChildProcessSpawner.ChildProcessSpawner,
                ChildProcessSpawner.make(() =>
                  Effect.succeed(
                    processHandle(
                      Effect.succeed(ChildProcessSpawner.ExitCode(0)),
                      Stream.make(new TextEncoder().encode(".git/MERGE_HEAD\n")),
                    ),
                  ),
                ),
              ),
              FileSystem.layerNoop({ exists: (target) => Effect.fail(denied("exists", target)) }),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );
});

describe("worktree porcelain", () => {
  it.effect("does not report entries marked prunable", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const entries = yield* git.listWorktrees("/repo");

      assert.deepStrictEqual(entries, [
        { path: "/repo", branch: "main" },
        { path: "/repo.worktrees/278-live\nprunable-looking-path", branch: "278-live" },
      ]);
    }).pipe(
      Effect.provide(
        gitLayerWithSpawner(
          ChildProcessSpawner.make(() =>
            Effect.succeed(
              processHandle(
                Effect.succeed(ChildProcessSpawner.ExitCode(0)),
                Stream.make(
                  new TextEncoder().encode(
                    [
                      [
                        "worktree /repo",
                        "HEAD 1111111111111111111111111111111111111111",
                        "branch refs/heads/main",
                      ],
                      [
                        "worktree /repo.worktrees/277-stale",
                        "HEAD 2222222222222222222222222222222222222222",
                        "branch refs/heads/277-stale",
                        "prunable gitdir file points to non-existent location",
                      ],
                      [
                        "worktree /repo.worktrees/278-live\nprunable-looking-path",
                        "HEAD 3333333333333333333333333333333333333333",
                        "branch refs/heads/278-live",
                      ],
                    ]
                      .map((fields) => fields.join("\0"))
                      .join("\0\0"),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("returns live entries when pruning stale registrations fails", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const entries = yield* git.listWorktrees("/repo");

      assert.deepStrictEqual(entries, [{ path: "/repo", branch: "main" }]);
      assert.deepStrictEqual(yield* Ref.get(yield* GitCommands), [
        "git worktree list --porcelain -z",
        "git worktree prune",
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer((text) => {
                const isPrune = text === "git worktree prune";
                const stdout = isPrune
                  ? Stream.empty
                  : Stream.make(
                      new TextEncoder().encode(
                        [
                          "worktree /repo\0branch refs/heads/main",
                          "worktree /repo.worktrees/277-stale\0branch refs/heads/277-stale\0prunable stale",
                        ].join("\0\0"),
                      ),
                    );
                return processHandle(Effect.succeed(ChildProcessSpawner.ExitCode(isPrune ? 1 : 0)), stdout);
              }),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );
});

describe("worktree removal", () => {
  it.effect("prunes after remove fails", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const error = yield* Effect.flip(git.removeWorktree("/repo", "/repo.worktrees/277-stale", true));

      assert.strictEqual(error.command, "git worktree remove --force /repo.worktrees/277-stale");
      assert.deepStrictEqual(yield* Ref.get(yield* GitCommands), [
        "git worktree remove --force /repo.worktrees/277-stale",
        "git worktree prune",
      ]);
    }).pipe(
      Effect.provide(
        gitLayer.pipe(
          Layer.provideMerge(
            Layer.mergeAll(
              recordedSpawnerLayer((text) => {
                const exitCode = text.includes(" worktree remove ") ? 1 : 0;
                return processHandle(Effect.succeed(ChildProcessSpawner.ExitCode(exitCode)));
              }),
              FileSystem.layerNoop({}),
              Path.layer,
            ),
          ),
        ),
      ),
    ),
  );

  it.effect("logs a completed removal when the following prune fails", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const logs = yield* GitLogProbe;
      yield* git.removeWorktree("/repo", "/repo.worktrees/277-stale", true);

      assert.deepStrictEqual(yield* logs.entries, [
        ["removed Git worktree", { worktreePath: "/repo.worktrees/277-stale", force: true }],
      ]);
      assert.deepStrictEqual(yield* Ref.get(yield* GitCommands), [
        "git worktree remove --force /repo.worktrees/277-stale",
        "git worktree prune",
      ]);
    }).pipe(
      Effect.provide(
        Layer.merge(
          gitLayer.pipe(
            Layer.provideMerge(
              Layer.mergeAll(
                recordedSpawnerLayer((text) => exitedProcess(text === "git worktree prune" ? 1 : 0)),
                FileSystem.layerNoop({}),
                Path.layer,
              ),
            ),
          ),
          GitLogProbe.captureLayer,
        ),
      ),
    ),
  );
});
