import { WorktreeFs } from "@cogwork/engine";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeSocketServer from "@effect/platform-node/NodeSocketServer";
import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as ChildProcess from "effect/process/ChildProcess";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as Ref from "effect/Ref";

import { exitedProcess } from "./platform-fixtures";
import { seatbeltSetupSandboxLayer } from "./platform-setup-sandbox";
import { captureWith } from "./platform-subprocess";
import { worktreeFsLayer } from "./platform-worktree-fs";

interface SpawnedCommand {
  readonly command: ChildProcess.StandardCommand;
  readonly temporaryDirectoryExisted: boolean;
}

const temporaryParameter = "-DTEMPORARY=";

const temporaryDirectoryOf = (command: ChildProcess.StandardCommand) =>
  command.args
    .filter(Predicate.isString)
    .find((arg) => arg.startsWith(temporaryParameter))
    ?.slice(temporaryParameter.length) ?? "";

class SpawnedCommands extends Context.Service<SpawnedCommands, Ref.Ref<ReadonlyArray<SpawnedCommand>>>()(
  "@cogwork/cli/platform-setup-sandbox.test/SpawnedCommands",
) {
  static readonly layer = Layer.effect(SpawnedCommands, Ref.make<ReadonlyArray<SpawnedCommand>>([]));

  static readonly spawnerLayer = (exitCode: number) =>
    Layer.effect(
      ChildProcessSpawner.ChildProcessSpawner,
      Effect.gen(function* () {
        const spawned = yield* SpawnedCommands;
        const fs = yield* FileSystem.FileSystem;
        const record = (command: ChildProcess.StandardCommand) =>
          fs.exists(temporaryDirectoryOf(command)).pipe(
            Effect.flatMap((temporaryDirectoryExisted) =>
              Ref.update(spawned, (commands) => [...commands, { command, temporaryDirectoryExisted }]),
            ),
            Effect.as(exitedProcess(exitCode)),
          );
        return ChildProcessSpawner.make((command) =>
          ChildProcess.isStandardCommand(command) ? record(command) : Effect.die("unsupported command"),
        );
      }),
    ).pipe(Layer.provideMerge(SpawnedCommands.layer));
}

const sandboxExecutable = "/usr/bin/sandbox-exec";

const seatbeltWorktreeFsLayer = (
  fileSystem: Layer.Layer<FileSystem.FileSystem>,
  options: { readonly daemonSocketPath: string; readonly exitCode: number },
) =>
  worktreeFsLayer.pipe(
    Layer.provide(seatbeltSetupSandboxLayer(options.daemonSocketPath)),
    Layer.provideMerge(SpawnedCommands.spawnerLayer(options.exitCode)),
    Layer.provideMerge(Layer.mergeAll(fileSystem, Path.layer)),
  );

const hostFileSystemWithSandboxExecutable = () =>
  Layer.effect(
    FileSystem.FileSystem,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      return FileSystem.FileSystem.of({
        ...fs,
        exists: (target) => (target === sandboxExecutable ? Effect.succeed(true) : fs.exists(target)),
      });
    }),
  ).pipe(Layer.provide(NodeServices.layer));

describe("worktree setup sandbox", () => {
  it.effect(
    "runs a setup step under sandbox-exec, writable only in the worktree and its own TMPDIR, with the daemon socket directory denied",
    () =>
      Effect.gen(function* () {
        const worktreeFs = yield* WorktreeFs.WorktreeFs;

        yield* worktreeFs.runCommand("/wt", "pnpm install");

        const [spawned] = yield* Ref.get(yield* SpawnedCommands);
        assert(spawned !== undefined);
        assert.deepStrictEqual(
          {
            command: spawned.command.command,
            args: spawned.command.args,
            cwd: spawned.command.options.cwd,
            env: spawned.command.options.env,
            extendEnv: spawned.command.options.extendEnv,
          },
          {
            command: "/usr/bin/sandbox-exec",
            args: [
              "-p",
              [
                "(version 1)",
                "(allow default)",
                "(deny file-write*)",
                '(allow file-write* (literal "/dev/null") (literal "/dev/tty") (literal "/dev/stdout") (literal "/dev/stderr") (regex #"^/dev/fd/[0-9]+$") (subpath (param "WORKTREE")) (subpath (param "TEMPORARY")))',
                '(deny file-write* (subpath (param "WORKTREE_GIT")))',
                "(deny file-link)",
                "(deny job-creation)",
                "(deny lsopen)",
                "(deny appleevent-send)",
                "(deny user-preference-write)",
                "(deny system-fcntl (fcntl-command 80 110))",
                "(deny file-ioctl (ioctl-command 2147578994))",
                '(deny network-outbound (remote unix-socket (subpath (param "DAEMON_SOCKETS"))))',
              ].join("\n"),
              "-DWORKTREE=/private/wt",
              "-DTEMPORARY=/private/var/T/cogwork-setup-1",
              "-DWORKTREE_GIT=/private/wt/.git",
              "-DDAEMON_SOCKETS=/private/home/.cogwork",
              "--",
              "/bin/sh",
              "-c",
              "pnpm install",
            ],
            cwd: "/wt",
            env: { TMPDIR: "/private/var/T/cogwork-setup-1" },
            extendEnv: true,
          },
        );
      }).pipe(
        Effect.provide(
          seatbeltWorktreeFsLayer(
            FileSystem.layerNoop({
              exists: () => Effect.succeed(true),
              makeTempDirectory: () => Effect.succeed("/var/T/cogwork-setup-1"),
              remove: () => Effect.void,
              realPath: (target) => Effect.succeed(`/private${target}`),
            }),
            { daemonSocketPath: "/home/.cogwork/cogwork.sock", exitCode: 0 },
          ),
        ),
      ),
  );

  it.effect.each([
    { outcome: "completes", exitCode: 0 },
    { outcome: "fails", exitCode: 1 },
  ])("removes the setup step's TMPDIR after the step $outcome", ({ exitCode }) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const worktree = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-setup-worktree-" });

      yield* Effect.exit(worktreeFs.runCommand(worktree, "pnpm install"));

      const [spawned] = yield* Ref.get(yield* SpawnedCommands);
      assert(spawned !== undefined);
      assert.isTrue(spawned.temporaryDirectoryExisted);
      assert.isFalse(yield* fs.exists(temporaryDirectoryOf(spawned.command)));
    }).pipe(
      Effect.scoped,
      Effect.provide(
        seatbeltWorktreeFsLayer(hostFileSystemWithSandboxExecutable(), {
          daemonSocketPath: "/nonexistent/.cogwork/cogwork.sock",
          exitCode,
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
      assert.strictEqual(error._tag, "WorktreeFsError");
      assert.strictEqual(error.operation, "pnpm install");
      assert.isFalse(error.retryable);
      assert.deepStrictEqual(yield* Ref.get(yield* SpawnedCommands), []);
    }).pipe(
      Effect.provide(
        seatbeltWorktreeFsLayer(FileSystem.layerNoop({ exists: () => Effect.succeed(false) }), {
          daemonSocketPath: "/home/.cogwork/cogwork.sock",
          exitCode: 0,
        }),
      ),
    ),
  );
});

const skipUnlessHostAppliesSandbox = (skip: (condition: boolean, note: string) => void) =>
  Effect.gen(function* () {
    const capture = captureWith(yield* ChildProcessSpawner.ChildProcessSpawner);
    return yield* capture(
      ChildProcess.make(sandboxExecutable, ["-p", "(version 1)\n(allow default)", "/usr/bin/true"]),
    );
  }).pipe(
    Effect.map((result) => result.exitCode === 0),
    Effect.orElseSucceed(() => false),
    Effect.map((applies) =>
      skip(!applies, "this host cannot apply a Seatbelt sandbox, for example inside another sandbox"),
    ),
  );

const confinedWorktreeFsLayer = (daemonSocketPath: string) =>
  worktreeFsLayer.pipe(
    Layer.provide(seatbeltSetupSandboxLayer(daemonSocketPath)),
    Layer.provide(NodeServices.layer),
  );

const confinedRunCommand = (daemonSocketPath: string, cwd: string, command: string) =>
  Effect.gen(function* () {
    const worktreeFs = yield* WorktreeFs.WorktreeFs;
    return yield* worktreeFs.runCommand(cwd, command);
  }).pipe(Effect.provide(confinedWorktreeFsLayer(daemonSocketPath)));

const connectScript =
  'require("node:net").connect(process.argv[1]).on("connect", () => process.exit(0)).on("error", (error) => { console.error(error.code); process.exit(3); })';

const connectCommand = (socketPath: string) => `node -e '${connectScript}' '${socketPath}'`;

describe("worktree setup sandbox on a host that applies it", () => {
  it.effect(
    "refuses a connection to a socket in the daemon socket directory and allows one elsewhere",
    ({ skip }) =>
      Effect.gen(function* () {
        yield* skipUnlessHostAppliesSandbox(skip);
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const daemonHome = yield* fs.makeTempDirectoryScoped({ prefix: "cw-home-" });
        const elsewhere = yield* fs.makeTempDirectoryScoped({ prefix: "cw-other-" });
        const worktree = yield* fs.makeTempDirectoryScoped({ prefix: "cw-worktree-" });
        const daemonSocket = path.join(daemonHome, "cogwork.sock");
        const otherSocket = path.join(elsewhere, "other.sock");
        yield* NodeSocketServer.make({ path: daemonSocket });
        yield* NodeSocketServer.make({ path: otherSocket });

        const refused = yield* Effect.flip(
          confinedRunCommand(daemonSocket, worktree, connectCommand(daemonSocket)),
        );
        yield* confinedRunCommand(daemonSocket, worktree, connectCommand(otherSocket));

        assert.deepStrictEqual(
          { exitCode: refused.exitCode, output: refused.output },
          { exitCode: 3, output: "EPERM\n" },
        );
      }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  it.effect(
    "allows writes to the step's TMPDIR and refuses /private/tmp and the engine's TMPDIR",
    ({ skip }) =>
      Effect.gen(function* () {
        yield* skipUnlessHostAppliesSandbox(skip);
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const daemonHome = yield* fs.makeTempDirectoryScoped({ prefix: "cw-home-" });
        const worktree = yield* fs.makeTempDirectoryScoped({ prefix: "cw-worktree-" });
        const engineSibling = yield* fs.makeTempDirectoryScoped({ prefix: "cw-sibling-" });
        const daemonSocket = path.join(daemonHome, "cogwork.sock");
        const run = (command: string) => confinedRunCommand(daemonSocket, worktree, command);

        yield* run('touch "$TMPDIR/written"');
        const sharedTemporary = yield* Effect.flip(run(`touch /private/tmp/${path.basename(worktree)}`));
        const engineTemporary = yield* Effect.flip(run(`touch '${engineSibling}/written'`));

        assert.include(sharedTemporary.message, "Operation not permitted");
        assert.include(engineTemporary.message, "Operation not permitted");
      }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
