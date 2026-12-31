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
import * as WorktreeFs from "./worktree-fs";

class SpawnedCommands extends Context.Service<
  SpawnedCommands,
  Ref.Ref<ReadonlyArray<ChildProcess.StandardCommand>>
>()("@cogwork/engine/git/platform-setup-sandbox.test/SpawnedCommands") {
  static readonly layer = Layer.effect(
    SpawnedCommands,
    Ref.make<ReadonlyArray<ChildProcess.StandardCommand>>([]),
  );

  static readonly spawnerLayer = Layer.effect(
    ChildProcessSpawner.ChildProcessSpawner,
    Effect.map(SpawnedCommands, (spawned) =>
      ChildProcessSpawner.make((command) =>
        ChildProcess.isStandardCommand(command)
          ? Ref.update(spawned, (commands) => [...commands, command]).pipe(Effect.as(exitedProcess(0)))
          : Effect.die("unsupported command"),
      ),
    ),
  ).pipe(Layer.provideMerge(SpawnedCommands.layer));
}

const sandboxExecutable = "/usr/bin/sandbox-exec";

const withoutSandboxExec = (command: ChildProcess.StandardCommand) => {
  const args = command.args.filter(Predicate.isString);
  const [executable = "", ...rest] = args.slice(args.indexOf("--") + 1);
  return ChildProcess.make(executable, rest, command.options);
};

const recordedWorktreeFsLayer = (fileSystem: Partial<FileSystem.FileSystem>) =>
  worktreeFsLayer.pipe(
    Layer.provide(seatbeltSetupSandboxLayer("/home/.cogwork/cogwork.sock")),
    Layer.provideMerge(
      Layer.mergeAll(SpawnedCommands.spawnerLayer, FileSystem.layerNoop(fileSystem), Path.layer),
    ),
  );

const unconfinedHostWorktreeFsLayer = (daemonSocketPath: string) =>
  worktreeFsLayer.pipe(
    Layer.provide(seatbeltSetupSandboxLayer(daemonSocketPath)),
    Layer.provideMerge(
      Layer.mergeAll(
        Layer.effect(
          ChildProcessSpawner.ChildProcessSpawner,
          Effect.map(ChildProcessSpawner.ChildProcessSpawner, (host) =>
            ChildProcessSpawner.make((command) =>
              ChildProcess.isStandardCommand(command)
                ? host.spawn(withoutSandboxExec(command))
                : Effect.die("unsupported command"),
            ),
          ),
        ),
        Layer.effect(
          FileSystem.FileSystem,
          Effect.map(FileSystem.FileSystem, (fs) =>
            FileSystem.FileSystem.of({
              ...fs,
              exists: (target) => (target === sandboxExecutable ? Effect.succeed(true) : fs.exists(target)),
            }),
          ),
        ),
        Path.layer,
      ),
    ),
    Layer.provide(NodeServices.layer),
  );

const sandboxPrefix = [
  "-p",
  [
    "(version 1)",
    "(allow default)",
    "(deny file-write*)",
    '(allow file-write* (literal "/dev/null") (literal "/dev/tty") (literal "/dev/stdout") (literal "/dev/stderr") (regex #"^/dev/fd/[0-9]+$") (regex #"^/private/tmp/pnpm-[a-z-]+-[0-9]+(/|$)") (subpath (param "WORKTREE")) (subpath (param "TEMPORARY")))',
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
];

describe("worktree setup sandbox", () => {
  it.effect(
    "confines a setup step to the worktree and its own TMPDIR with the daemon sockets denied, then removes the TMPDIR under the same profile",
    () =>
      Effect.gen(function* () {
        const worktreeFs = yield* WorktreeFs.WorktreeFs;

        yield* worktreeFs.runCommand("/wt", "pnpm install");

        const spawned = yield* Ref.get(yield* SpawnedCommands);
        assert.deepStrictEqual(
          spawned.map(({ command, args, options }) => ({
            command,
            args,
            cwd: options.cwd,
            env: options.env,
            extendEnv: options.extendEnv,
          })),
          [
            {
              command: "/usr/bin/sandbox-exec",
              args: [...sandboxPrefix, "/bin/sh", "-c", "pnpm install"],
              cwd: "/wt",
              env: { TMPDIR: "/private/var/T/cogwork-setup-1" },
              extendEnv: true,
            },
            {
              command: "/usr/bin/sandbox-exec",
              args: [...sandboxPrefix, "/bin/rm", "-rf", "--", "/private/var/T/cogwork-setup-1"],
              cwd: undefined,
              env: undefined,
              extendEnv: undefined,
            },
          ],
        );
      }).pipe(
        Effect.provide(
          recordedWorktreeFsLayer({
            exists: () => Effect.succeed(true),
            makeTempDirectory: () => Effect.succeed("/var/T/cogwork-setup-1"),
            realPath: (target) => Effect.succeed(`/private${target}`),
          }),
        ),
      ),
  );

  it.effect.each([
    { outcome: "completes", exitCode: 0 },
    { outcome: "fails", exitCode: 1 },
  ])("removes the setup step's TMPDIR after the step $outcome", ({ exitCode }) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const worktreeFs = yield* WorktreeFs.WorktreeFs;
      const worktree = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-setup-worktree-" });

      yield* Effect.exit(
        worktreeFs.runCommand(
          worktree,
          `test -d "$TMPDIR" || exit 9; touch "$TMPDIR/residue"; printf %s "$TMPDIR" > tmpdir-path; exit ${exitCode}`,
        ),
      );

      const temporaryDirectory = yield* fs.readFileString(path.join(worktree, "tmpdir-path"));
      assert.notStrictEqual(temporaryDirectory, "");
      assert.isFalse(yield* fs.exists(temporaryDirectory));
    }).pipe(
      Effect.scoped,
      Effect.provide(unconfinedHostWorktreeFsLayer("/nonexistent/.cogwork/cogwork.sock")),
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
    }).pipe(Effect.provide(recordedWorktreeFsLayer({ exists: () => Effect.succeed(false) }))),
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

const confinedRefusal = (daemonSocketPath: string, cwd: string, command: string) =>
  confinedRunCommand(daemonSocketPath, cwd, command).pipe(
    Effect.matchEffect({
      onFailure: Effect.succeed,
      onSuccess: () => Effect.die(new Error(`the setup sandbox allowed: ${command}`)),
    }),
  );

const connectScript =
  'require("node:net").connect(process.argv[1]).on("connect", () => process.exit(0)).on("error", (error) => { console.error(error.code); process.exit(3); })';

const connectCommand = (socketPath: string) => `node -e '${connectScript}' '${socketPath}'`;

describe("worktree setup sandbox on a host that applies it", () => {
  it.effect(
    "refuses a connection to the daemon socket, directly or through a symlink, and allows a socket elsewhere",
    ({ skip }) =>
      Effect.gen(function* () {
        yield* skipUnlessHostAppliesSandbox(skip);
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const daemonHome = yield* fs.makeTempDirectoryScoped({ prefix: "cw-home-" });
        const elsewhere = yield* fs.makeTempDirectoryScoped({ prefix: "cw-other-" });
        const worktree = yield* fs.makeTempDirectoryScoped({ prefix: "cw-worktree-" });
        const daemonSocket = path.join(daemonHome, "cogwork.sock");
        const alias = path.join(worktree, "alias.sock");
        const otherSocket = path.join(elsewhere, "other.sock");
        yield* NodeSocketServer.make({ path: daemonSocket });
        yield* NodeSocketServer.make({ path: otherSocket });
        yield* fs.symlink(daemonSocket, alias);
        const refusals = yield* Effect.forEach(
          [daemonSocket, alias],
          (socketPath) => confinedRefusal(daemonSocket, worktree, connectCommand(socketPath)),
          {
            concurrency: 1,
          },
        );
        yield* confinedRunCommand(daemonSocket, worktree, connectCommand(otherSocket));

        assert.deepStrictEqual(
          refusals.map(({ exitCode, output }) => ({ exitCode, output })),
          [
            { exitCode: 3, output: "EPERM\n" },
            { exitCode: 3, output: "EPERM\n" },
          ],
        );
      }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  it.effect(
    "allows writes to the step's TMPDIR and pnpm's lock directories, refuses the rest of /private/tmp and the engine's TMPDIR, and removes the step's TMPDIR",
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
        const refuse = (command: string) => confinedRefusal(daemonSocket, worktree, command);

        yield* run('touch "$TMPDIR/written" && printf %s "$TMPDIR" > tmpdir-path');
        const pnpmLock = `/private/tmp/pnpm-store-operation-locks-$(id -u)/${path.basename(worktree)}`;
        yield* run(`mkdir -p "$(dirname "${pnpmLock}")" && touch "${pnpmLock}" && rm "${pnpmLock}"`);
        const sharedTemporary = yield* refuse(`touch /private/tmp/${path.basename(worktree)}-outside`);
        const engineTemporary = yield* refuse(`touch '${engineSibling}/written'`);
        const stepTemporary = yield* fs.readFileString(path.join(worktree, "tmpdir-path"));

        assert.include(sharedTemporary.message, "Operation not permitted");
        assert.include(engineTemporary.message, "Operation not permitted");
        assert.isFalse(yield* fs.exists(stepTemporary));
      }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
