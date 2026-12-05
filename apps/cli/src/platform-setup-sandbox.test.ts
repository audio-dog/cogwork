import { WorktreeFs } from "@cogwork/engine";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Ref from "effect/Ref";

import { exitedProcess } from "./platform-fixtures";
import { seatbeltArguments, seatbeltSetupSandboxLayer } from "./platform-setup-sandbox";
import { worktreeFsLayer } from "./platform-worktree-fs";

class SpawnedCommands extends Context.Service<
  SpawnedCommands,
  Ref.Ref<ReadonlyArray<ChildProcess.Command>>
>()("@cogwork/cli/platform-setup-sandbox.test/SpawnedCommands") {
  static readonly layer = Layer.effect(SpawnedCommands, Ref.make<ReadonlyArray<ChildProcess.Command>>([]));

  static readonly spawnerLayer = Layer.effect(
    ChildProcessSpawner.ChildProcessSpawner,
    Effect.map(SpawnedCommands, (spawned) =>
      ChildProcessSpawner.make((command) =>
        Ref.update(spawned, (commands) => [...commands, command]).pipe(Effect.as(exitedProcess(0))),
      ),
    ),
  ).pipe(Layer.provideMerge(SpawnedCommands.layer));
}

const seatbeltWorktreeFsLayer = (fileSystem: Partial<FileSystem.FileSystem>) =>
  worktreeFsLayer.pipe(
    Layer.provide(seatbeltSetupSandboxLayer),
    Layer.provideMerge(
      Layer.mergeAll(SpawnedCommands.spawnerLayer, FileSystem.layerNoop(fileSystem), Path.layer),
    ),
  );

describe("worktree setup sandbox", () => {
  it("allows writes only to the worktree but its .git entry, the temporary directories, pnpm's directories, and terminal devices", () => {
    assert.deepStrictEqual(seatbeltArguments("/private/wt", "/Users/me", "/private/var/folders/T"), [
      "-p",
      [
        "(version 1)",
        "(allow default)",
        "(deny file-write*)",
        '(allow file-write* (literal "/dev/null") (literal "/dev/tty") (literal "/dev/stdout") (literal "/dev/stderr") (literal "/dev/dtracehelper") (literal "/dev/ptmx") (regex #"^/dev/fd/[0-9]+$") (regex #"^/dev/ttys[0-9]+$") (subpath (param "WORKTREE")) (subpath (param "TEMPORARY")) (subpath (param "USER_TEMPORARY")) (subpath (param "PNPM_HOME")) (subpath (param "PNPM_CACHE")) (subpath (param "PNPM_STATE")))',
        '(deny file-write* (subpath (param "WORKTREE_GIT")))',
      ].join("\n"),
      "-DWORKTREE=/private/wt",
      "-DTEMPORARY=/private/tmp",
      "-DUSER_TEMPORARY=/private/var/folders/T",
      "-DPNPM_HOME=/Users/me/Library/pnpm",
      "-DPNPM_CACHE=/Users/me/Library/Caches/pnpm",
      "-DPNPM_STATE=/Users/me/.local/state/pnpm",
      "-DWORKTREE_GIT=/private/wt/.git",
    ]);
  });

  it.effect("runs a setup command under sandbox-exec, confined to the worktree's real path", () =>
    Effect.gen(function* () {
      const worktreeFs = yield* WorktreeFs.WorktreeFs;

      yield* worktreeFs.runCommand("/wt", "pnpm install");

      const [command] = yield* Ref.get(yield* SpawnedCommands);
      assert(command !== undefined && ChildProcess.isStandardCommand(command));
      assert.strictEqual(command.command, "/usr/bin/sandbox-exec");
      assert.strictEqual(command.options.cwd, "/wt");
      assert.include(command.args, "-DWORKTREE=/private/wt");
      assert.deepStrictEqual(command.args.slice(-4), ["--", "/bin/sh", "-c", "pnpm install"]);
    }).pipe(
      Effect.provide(
        seatbeltWorktreeFsLayer({
          exists: () => Effect.succeed(true),
          realPath: (target) => Effect.succeed(`/private${target}`),
        }),
      ),
    ),
  );

  it.effect("refuses to run setup on a host without sandbox-exec", () =>
    Effect.gen(function* () {
      const worktreeFs = yield* WorktreeFs.WorktreeFs;

      const error = yield* Effect.flip(worktreeFs.runCommand("/wt", "pnpm install"));

      assert.strictEqual(
        error.message,
        "Worktree setup runs only in the macOS sandbox /usr/bin/sandbox-exec, and this host does not have it",
      );
      assert.strictEqual(error.operation, "pnpm install");
      assert.isFalse(error.retryable);
      assert.deepStrictEqual(yield* Ref.get(yield* SpawnedCommands), []);
    }).pipe(Effect.provide(seatbeltWorktreeFsLayer({ exists: () => Effect.succeed(false) }))),
  );
});
