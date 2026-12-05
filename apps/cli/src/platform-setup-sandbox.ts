import { WorktreeFs } from "@cogwork/engine";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as ChildProcess from "effect/process/ChildProcess";
import type * as Scope from "effect/Scope";

import { describe } from "./platform-failure";

export interface SetupSandboxService {
  readonly confine: (
    operation: string,
    worktree: string,
    argv: readonly [string, ...Array<string>],
  ) => Effect.Effect<ChildProcess.Command, WorktreeFs.WorktreeFsError, Scope.Scope>;
}

export class SetupSandbox extends Context.Service<SetupSandbox, SetupSandboxService>()(
  "@cogwork/cli/platform-setup-sandbox/SetupSandbox",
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

const seatbeltArguments = (paths: {
  readonly worktree: string;
  readonly temporaryDirectory: string;
  readonly daemonSocketDirectory: string;
}) => {
  const writable = { WORKTREE: paths.worktree, TEMPORARY: paths.temporaryDirectory };
  const writableSubpaths = Object.keys(writable).map((name) => `(subpath (param "${name}"))`);
  const profile = [
    "(version 1)",
    "(allow default)",
    "(deny file-write*)",
    `(allow file-write* ${[...writableDevices, ...writableSubpaths].join(" ")})`,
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
const nestedSandboxOutput = "sandbox_apply: Operation not permitted";

export const nestedSandboxMessage =
  "The cogwork daemon runs inside another sandbox (for example one that a Claude Code or Codex session started), so it cannot sandbox Worktree setup. Restart the daemon outside that sandbox.";

export const isNestedSandboxRefusal = (result: { readonly exitCode: number; readonly output: string }) =>
  result.exitCode === nestedSandboxExitCode && result.output.includes(nestedSandboxOutput);

export const seatbeltSetupSandboxLayer = (daemonSocketPath: string) =>
  Layer.effect(
    SetupSandbox,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const daemonSocketDirectory = path.dirname(daemonSocketPath);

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
        const createdTemporaryDirectory = yield* Effect.acquireRelease(
          fs.makeTempDirectory({ prefix: "cogwork-setup-" }).pipe(Effect.mapError(refuseCause)),
          (created) =>
            fs
              .remove(created, { recursive: true, force: true })
              .pipe(
                Effect.catch((error) =>
                  Effect.logWarning("Worktree setup temporary directory was not removed", created, error),
                ),
              ),
        );
        const [realWorktree, temporaryDirectory, realSocketDirectory] = yield* Effect.all(
          [
            fs.realPath(worktree),
            fs.realPath(createdTemporaryDirectory),
            fs.realPath(daemonSocketDirectory).pipe(Effect.orElseSucceed(() => daemonSocketDirectory)),
          ],
          { concurrency: 1 },
        ).pipe(Effect.mapError(refuseCause));
        return ChildProcess.make(
          sandboxExecutable,
          [
            ...seatbeltArguments({
              worktree: realWorktree,
              temporaryDirectory,
              daemonSocketDirectory: realSocketDirectory,
            }),
            "--",
            ...argv,
          ],
          { cwd: worktree, env: { TMPDIR: temporaryDirectory }, extendEnv: true },
        );
      });

      return SetupSandbox.of({ confine });
    }),
  );
