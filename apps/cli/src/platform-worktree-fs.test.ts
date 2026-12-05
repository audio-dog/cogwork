import { ContextFs, Git, WorktreeFs } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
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
  unconfinedWorktreeFsLayer,
  worktreeFsTestLayer,
} from "./platform-fixtures";
import { SetupSandbox } from "./platform-setup-sandbox";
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

  it.effect("removes debris under a worktree folder whose name starts with two dots", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-dotted-debris-" });
      const target = path.join(root, "..cache", "worktree");
      yield* fs.makeDirectory(target, { recursive: true });
      yield* fs.writeFileString(path.join(target, "cache"), "residue");

      assert.isTrue(yield* worktreeFs.removeDebris(root, target));
      assert.isFalse(yield* fs.exists(target));
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  it.effect("refuses debris that resolves to the root's parent", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const container = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-escape-" });
      const root = path.join(container, "root");
      yield* fs.makeDirectory(root);
      const victim = path.join(container, "victim");
      yield* fs.makeDirectory(victim);
      yield* fs.writeFileString(path.join(victim, "keep"), "user data");

      const error = yield* Effect.flip(worktreeFs.removeDebris(root, victim));

      assert.strictEqual(error.message, `${victim} resolves outside worktree root ${root}`);
      assert.isFalse(error.retryable);
      assert.isTrue(yield* fs.exists(path.join(victim, "keep")));
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );
});

class ConfinedSteps extends Context.Service<
  ConfinedSteps,
  Ref.Ref<ReadonlyArray<{ readonly operation: string; readonly worktree: string }>>
>()("@cogwork/cli/platform-worktree-fs.test/ConfinedSteps") {
  static readonly layer = Layer.effect(
    ConfinedSteps,
    Ref.make<ReadonlyArray<{ readonly operation: string; readonly worktree: string }>>([]),
  );

  static readonly sandboxLayer = Layer.effect(
    SetupSandbox,
    Effect.map(ConfinedSteps, (steps) =>
      SetupSandbox.of({
        confine: (operation, worktree) =>
          Ref.update(steps, (recorded) => [...recorded, { operation, worktree }]).pipe(
            Effect.as(ChildProcess.make("true", [])),
          ),
      }),
    ),
  ).pipe(Layer.provideMerge(ConfinedSteps.layer));
}

const recordingSandboxWorktreeFsLayer = worktreeFsLayer.pipe(
  Layer.provideMerge(Layer.mergeAll(ConfinedSteps.sandboxLayer, NodeServices.layer)),
);

describe("worktree setup links", () => {
  it.effect("runs every linked path and setup command through the setup sandbox", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-confined-" });
      const linkPath = path.join(root, "apps", "web", ".env.local");

      yield* worktreeFs.linkFile(root, "/repo/apps/web/.env.local", linkPath);
      yield* worktreeFs.runCommand(root, "pnpm install");

      assert.deepStrictEqual(yield* Ref.get(yield* ConfinedSteps), [
        { operation: `link ${linkPath}`, worktree: root },
        { operation: "pnpm install", worktree: root },
      ]);
      assert.deepStrictEqual(yield* fs.readDirectory(root), []);
    }).pipe(Effect.scoped, Effect.provide(recordingSandboxWorktreeFsLayer)),
  );

  it.effect("links a file under a folder whose name starts with two dots", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-dotted-link-" });
      const target = path.join(root, "source.env");
      const linkPath = path.join(root, "..cache", ".env");
      yield* fs.writeFileString(target, "TOKEN=1");

      yield* worktreeFs.linkFile(root, target, linkPath);

      assert.strictEqual(yield* fs.readLink(linkPath), target);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );

  const blockedParents = [
    { obstacle: "a symlink loop", plant: (fs: FileSystem.FileSystem, at: string) => fs.symlink(at, at) },
    {
      obstacle: "a regular file",
      plant: (fs: FileSystem.FileSystem, at: string) => fs.writeFileString(at, "not a directory"),
    },
    {
      obstacle: "a dangling symlink",
      plant: (fs: FileSystem.FileSystem, at: string) => fs.symlink(`${at}-missing`, at),
    },
  ];

  it.effect.each(blockedParents)("stops without retry when the link parent crosses $obstacle", ({ plant }) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-worktree-blocked-link-" });
      const obstacle = path.join(root, "planted");
      yield* plant(fs, obstacle);
      const linkPath = path.join(obstacle, "nested", ".env");

      const error = yield* Effect.flip(worktreeFs.linkFile(root, path.join(root, "source.env"), linkPath));

      assert.strictEqual(error._tag, "WorktreeFsError");
      assert.strictEqual(error.operation, `link ${linkPath}`);
      assert.isFalse(error.retryable);
    }).pipe(Effect.scoped, Effect.provide(worktreeFsTestLayer)),
  );
});

describe("platform read failures", () => {
  const statDeniedWorktreeFsLayer: Layer.Layer<WorktreeFs.WorktreeFs> = unconfinedWorktreeFsLayer.pipe(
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
