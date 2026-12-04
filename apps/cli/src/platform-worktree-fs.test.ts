import { ContextFs, Git, WorktreeFs } from "@cogwork/engine";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { contextFsLayer, gitLayer } from "./platform";
import {
  GitCommands,
  GitLogProbe,
  debrisInspectionFailureLayer,
  denied,
  exitedProcess,
  gitLayerWithSpawner,
  hangingSpawnerLayer,
  processHandle,
  recordedGitLayer,
  setupCommandFailures,
  setupEnvironmentLayer,
  setupFailureLayer,
  worktreeFsTestLayer,
} from "./platform-fixtures";
import { worktreeFsLayer } from "./platform-worktree-fs";

describe("worktree setup commands", () => {
  it.layer(setupEnvironmentLayer)((it) => {
    it.effect("spawns the command with the host environment unchanged", () =>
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

describe("worktree link", () => {
  it.effect("refuses a link whose parent is a symlink outside the worktree root", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-root-" });
      const outside = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-outside-" });
      const repo = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-repo-" });
      const target = path.join(repo, ".env.local");
      yield* fs.writeFileString(target, "repo secrets");
      const victim = path.join(outside, ".env.local");
      yield* fs.writeFileString(victim, "user secrets");
      yield* fs.makeDirectory(path.join(root, "apps"));
      yield* fs.symlink(outside, path.join(root, "apps", "web"));

      const linkPath = path.join(root, "apps", "web", ".env.local");

      const error = yield* Effect.flip(worktreeFs.linkFile(root, target, linkPath));

      assert.isFalse(error.retryable);
      assert.strictEqual(error.message, `${linkPath} resolves outside worktree root ${root}`);
      assert.strictEqual(yield* fs.readFileString(victim), "user secrets");
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("creates no directory through an ancestor symlinked outside the worktree root", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-root-" });
      const outside = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-outside-" });
      yield* fs.symlink(outside, path.join(root, "apps"));

      const linkPath = path.join(root, "apps", "web", ".env.local");

      const error = yield* Effect.flip(worktreeFs.linkFile(root, "/repo/apps/web/.env.local", linkPath));

      assert.isFalse(error.retryable);
      assert.strictEqual(error.message, `${linkPath} resolves outside worktree root ${root}`);
      assert.deepStrictEqual(yield* fs.readDirectory(outside), []);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("creates no directory outside the worktree root through a parent segment after a symlink", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-root-" });
      const outside = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-outside-" });
      yield* fs.makeDirectory(path.join(outside, "inner"));
      yield* fs.makeDirectory(path.join(root, "apps"));
      yield* fs.symlink(path.join(outside, "inner"), path.join(root, "apps", "web"));

      yield* Effect.ignore(worktreeFs.linkFile(root, "/repo/.env", `${root}/apps/web/../shared/.env`));

      assert.deepStrictEqual(yield* fs.readDirectory(outside), ["inner"]);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("links a nested path inside the worktree and replaces the file there", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const repo = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-repo-" });
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-root-" });
      const target = path.join(repo, ".env.local");
      yield* fs.writeFileString(target, "repo secrets");
      const appsLink = path.join(root, "apps", "web", ".env.local");
      const docsLink = path.join(root, "docs", ".env.local");
      yield* fs.makeDirectory(path.dirname(docsLink));
      yield* fs.writeFileString(docsLink, "stale copy");

      yield* worktreeFs.linkFile(root, target, appsLink);
      yield* worktreeFs.linkFile(root, target, docsLink);

      assert.strictEqual(yield* fs.readLink(appsLink), target);
      assert.strictEqual(yield* fs.readLink(docsLink), target);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );
});

describe("platform read failures", () => {
  const statDeniedWorktreeFsLayer: Layer.Layer<WorktreeFs.WorktreeFs> = worktreeFsLayer.pipe(
    Layer.provide(
      Layer.mergeAll(
        hangingSpawnerLayer,
        FileSystem.layerNoop({ stat: (target) => Effect.fail(denied("stat", target)) }),
        Path.layer,
      ),
    ),
  );

  const readDeniedContextFsLayer: Layer.Layer<ContextFs.ContextFs> = contextFsLayer.pipe(
    Layer.provide(
      Layer.mergeAll(
        FileSystem.layerNoop({ readFileString: (target) => Effect.fail(denied("readFileString", target)) }),
        Path.layer,
      ),
    ),
  );

  const existsDeniedGitLayer: Layer.Layer<Git.Git> = gitLayer.pipe(
    Layer.provide(
      Layer.mergeAll(
        Layer.succeed(
          ChildProcessSpawner.ChildProcessSpawner,
          ChildProcessSpawner.make(() => Effect.succeed(exitedProcess(0, ".git/MERGE_HEAD\n"))),
        ),
        FileSystem.layerNoop({ exists: (target) => Effect.fail(denied("exists", target)) }),
        Path.layer,
      ),
    ),
  );

  it.effect("keeps a stat permission failure typed", () =>
    Effect.gen(function* () {
      const fs = yield* WorktreeFs.WorktreeFs;
      const error = yield* Effect.flip(fs.stat("/private/repo"));

      assert.strictEqual(error._tag, "WorktreeFsError");
      assert.strictEqual(error.operation, "stat /private/repo");
    }).pipe(Effect.provide(statDeniedWorktreeFsLayer)),
  );

  it.effect("keeps a file-read permission failure typed", () =>
    Effect.gen(function* () {
      const fs = yield* ContextFs.ContextFs;
      const error = yield* Effect.flip(fs.readFile("/private/AGENTS.md"));

      assert.strictEqual(error._tag, "ContextFsError");
      assert.strictEqual(error.operation, "read /private/AGENTS.md");
    }).pipe(Effect.provide(readDeniedContextFsLayer)),
  );

  it.effect("keeps an existence-check permission failure typed", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const error = yield* Effect.flip(git.operationInProgress("/private/repo"));

      assert.strictEqual(error._tag, "GitError");
      assert.strictEqual(error.command, "git rev-parse --git-path MERGE_HEAD");
    }).pipe(Effect.provide(existsDeniedGitLayer)),
  );
});

describe("worktree porcelain", () => {
  const stalePorcelain = [
    "worktree /repo\0branch refs/heads/main",
    "worktree /repo.worktrees/277-stale\0branch refs/heads/277-stale\0prunable stale",
  ].join("\0\0");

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
        recordedGitLayer((text) =>
          text === "git worktree prune" ? exitedProcess(1) : exitedProcess(0, stalePorcelain),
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
      Effect.provide(recordedGitLayer((text) => exitedProcess(text.includes(" worktree remove ") ? 1 : 0))),
    ),
  );

  it.effect("logs a completed removal when the following prune fails", () =>
    Effect.gen(function* () {
      const git = yield* Git.Git;
      const logs = yield* GitLogProbe;
      yield* git.removeWorktree("/repo", "/repo.worktrees/277-stale", true);

      assert.deepStrictEqual(yield* Ref.get(logs), [
        ["removed Git worktree", { worktreePath: "/repo.worktrees/277-stale", force: true }],
      ]);
      assert.deepStrictEqual(yield* Ref.get(yield* GitCommands), [
        "git worktree remove --force /repo.worktrees/277-stale",
        "git worktree prune",
      ]);
    }).pipe(
      Effect.provide(
        Layer.merge(
          recordedGitLayer((text) => exitedProcess(text === "git worktree prune" ? 1 : 0)),
          GitLogProbe.captureLayer,
        ),
      ),
    ),
  );
});
