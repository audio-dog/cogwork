import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import type * as Scope from "effect/Scope";

import { describe } from "./platform-failure";
import { captureWith } from "./platform-subprocess";
import * as WorktreeFs from "./worktree-fs";

export interface SetupSandboxService {
  readonly confine: (
    operation: string,
    worktree: string,
    argv: readonly [string, ...Array<string>],
  ) => Effect.Effect<ChildProcess.Command, WorktreeFs.WorktreeFsError, Scope.Scope>;
}

export class SetupSandbox extends Context.Service<SetupSandbox, SetupSandboxService>()(
  "@cogwork/engine/git/platform-setup-sandbox/SetupSandbox",
) {}

// Only the system copy: a sandbox-exec found on PATH could be a binary the agent planted.
const sandboxExecutable = "/usr/bin/sandbox-exec";

const writableDevices = [
  '(literal "/dev/null")',
  '(literal "/dev/tty")',
  '(literal "/dev/stdout")',
  '(literal "/dev/stderr")',
  '(regex #"^/dev/fd/[0-9]+$")',
];

// pnpm 12 takes its store and install locks in `/private/tmp/pnpm-<name>-<uid>` and ignores TMPDIR,
// so every install fails without this grant. The directories hold lock files and no code.
const pnpmLockDirectories = '(regex #"^/private/tmp/pnpm-[a-z-]+-[0-9]+(/|$)")';

const fcntlMakeCompressed = 80;
const fcntlTransferExtents = 110;
const terminalInputInjection = 2147578994;

// Seatbelt applies the last matching rule, so each deny stays after every allow. The fcntl
// commands change a file through a read-only descriptor, which file-write* does not cover.
const refusedEscapes = [
  '(deny file-write* (subpath (param "WORKTREE_GIT")))',
  "(deny file-link)",
  "(deny job-creation)",
  "(deny lsopen)",
  "(deny appleevent-send)",
  "(deny user-preference-write)",
  `(deny system-fcntl (fcntl-command ${fcntlMakeCompressed} ${fcntlTransferExtents}))`,
  `(deny file-ioctl (ioctl-command ${terminalInputInjection}))`,
  '(deny network-outbound (remote unix-socket (subpath (param "DAEMON_SOCKETS"))))',
];

interface SandboxPaths {
  readonly worktree: string;
  readonly temporaryDirectory: string;
  readonly daemonSocketDirectory: string;
}

const seatbeltArguments = (paths: SandboxPaths) => {
  const writable = { WORKTREE: paths.worktree, TEMPORARY: paths.temporaryDirectory };
  const writableSubpaths = Object.keys(writable).map((name) => `(subpath (param "${name}"))`);
  const profile = [
    "(version 1)",
    "(allow default)",
    "(deny file-write*)",
    `(allow file-write* ${[...writableDevices, pnpmLockDirectories, ...writableSubpaths].join(" ")})`,
    ...refusedEscapes,
  ].join("\n");
  const parameters = Object.entries({
    ...writable,
    WORKTREE_GIT: `${paths.worktree}/.git`,
    DAEMON_SOCKETS: paths.daemonSocketDirectory,
  }).map(([name, value]) => `-D${name}=${value}`);
  return ["-p", profile, ...parameters];
};

const nestedSandboxExitCode = 71;
const nestedSandboxRefusal = "sandbox-exec: sandbox_apply: Operation not permitted";

export const nestedSandboxMessage =
  "The cogwork daemon runs inside another sandbox (for example one that a Claude Code or Codex session started), so it cannot sandbox Worktree setup. Restart the daemon outside that sandbox.";

export const isNestedSandboxRefusal = (result: {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}) =>
  result.exitCode === nestedSandboxExitCode &&
  result.stdout === "" &&
  result.stderr.trim() === nestedSandboxRefusal;

export const seatbeltSetupSandboxLayer = (daemonSocketPath: string) =>
  Layer.effect(
    SetupSandbox,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const capture = captureWith(yield* ChildProcessSpawner);

      const resolveExisting = (target: string): Effect.Effect<string, PlatformError.PlatformError> =>
        fs
          .realPath(target)
          .pipe(Effect.catchReason("PlatformError", "NotFound", () => resolveMissing(target)));

      const resolveMissing = (target: string) =>
        resolveExisting(path.dirname(target)).pipe(
          Effect.map((parent) => path.join(parent, path.basename(target))),
        );

      const confined = (paths: SandboxPaths, argv: ReadonlyArray<string>) => [
        ...seatbeltArguments(paths),
        "--",
        ...argv,
      ];

      // The step can still be running detached and swapping symlinks into its TMPDIR, so the
      // removal runs under the same profile: an unconfined recursive delete would follow them.
      const removeConfined = (paths: SandboxPaths) =>
        capture(
          ChildProcess.make(
            sandboxExecutable,
            confined(paths, ["/bin/rm", "-rf", "--", paths.temporaryDirectory]),
          ),
        ).pipe(
          Effect.filterOrFail(
            (result) => result.exitCode === 0,
            (result) => `rm exited with code ${result.exitCode}: ${result.stderr.trim()}`,
          ),
          Effect.catch((error) =>
            Effect.logWarning(
              "Worktree setup temporary directory was not removed",
              paths.temporaryDirectory,
              error,
            ),
          ),
        );

      const confine = Effect.fn("SetupSandbox.confine")(function* (
        operation: string,
        worktree: string,
        argv: readonly [string, ...Array<string>],
      ) {
        const refuse = (message: string) =>
          new WorktreeFs.WorktreeFsError({ operation, message, retryable: false });
        const refuseCause = (cause: unknown) => refuse(describe(cause));
        const available = yield* fs.exists(sandboxExecutable).pipe(Effect.mapError(refuseCause));
        if (!available) {
          return yield* refuse(
            `Worktree setup runs only in the macOS sandbox ${sandboxExecutable}, and this host does not have it`,
          );
        }
        const [realWorktree, daemonSocketDirectory] = yield* Effect.all(
          [fs.realPath(worktree), resolveExisting(path.dirname(daemonSocketPath))],
          { concurrency: 1 },
        ).pipe(Effect.mapError(refuseCause));
        const paths = yield* Effect.acquireRelease(
          fs.makeTempDirectory({ prefix: "cogwork-setup-" }).pipe(
            Effect.flatMap((created) => fs.realPath(created)),
            Effect.mapError(refuseCause),
            Effect.map((temporaryDirectory) => ({
              worktree: realWorktree,
              temporaryDirectory,
              daemonSocketDirectory,
            })),
          ),
          removeConfined,
        );
        return ChildProcess.make(sandboxExecutable, confined(paths, argv), {
          cwd: worktree,
          env: { TMPDIR: paths.temporaryDirectory },
          extendEnv: true,
        });
      });

      return SetupSandbox.of({ confine });
    }),
  );
