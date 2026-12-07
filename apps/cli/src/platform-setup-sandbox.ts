import * as os from "node:os";

import { WorktreeFs } from "@cogwork/engine";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as ChildProcess from "effect/process/ChildProcess";

import { describe } from "./platform-failure";

export interface SetupSandboxService {
  readonly confine: (
    operation: string,
    worktree: string,
    argv: readonly [string, ...Array<string>],
  ) => Effect.Effect<ChildProcess.Command, WorktreeFs.WorktreeFsError>;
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

// Seatbelt applies the last matching rule, so each deny stays after the write allow. The fcntl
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
];

// pnpm 12 reads `pnpm_config_*` and ignores `npm_config_*`. When the shared store refuses a write it
// does not move the store: it retries for about 90 seconds and then fails. A `packageManager` pin
// downloads that pnpm version into PNPM_HOME. `node_modules` is pnpm's own fallback store location,
// and repositories ignore it.
const pnpmDirectoriesIn = (worktree: string) => ({
  PNPM_HOME: `${worktree}/node_modules/.pnpm-home`,
  pnpm_config_store_dir: `${worktree}/node_modules/.pnpm-store`,
  pnpm_config_cache_dir: `${worktree}/node_modules/.pnpm-cache`,
  pnpm_config_state_dir: `${worktree}/node_modules/.pnpm-state`,
});

export const seatbeltArguments = (worktree: string, temporaryDirectory: string) => {
  const writable = {
    WORKTREE: worktree,
    TEMPORARY: "/private/tmp",
    USER_TEMPORARY: temporaryDirectory,
  };
  const writableSubpaths = Object.keys(writable).map((name) => `(subpath (param "${name}"))`);
  const profile = [
    "(version 1)",
    "(allow default)",
    "(deny file-write*)",
    `(allow file-write* ${[...writableDevices, ...writableSubpaths].join(" ")})`,
    ...refusedEscapes,
  ].join("\n");
  const parameters = Object.entries({ ...writable, WORKTREE_GIT: `${worktree}/.git` }).map(
    ([name, value]) => `-D${name}=${value}`,
  );
  return ["-p", profile, ...parameters];
};

export const seatbeltSetupSandboxLayer = Layer.effect(
  SetupSandbox,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;

    const confine = Effect.fn("SetupSandbox.confine")(function* (
      operation: string,
      worktree: string,
      argv: readonly [string, ...Array<string>],
    ) {
      const refuse = (message: string) =>
        new WorktreeFs.WorktreeFsError({ operation, message, retryable: false });
      const available = yield* fs
        .exists(sandboxExecutable)
        .pipe(Effect.mapError((cause) => refuse(describe(cause))));
      if (!available) {
        return yield* refuse(
          `Worktree setup runs only in the macOS sandbox ${sandboxExecutable}, and this host does not have it`,
        );
      }
      const [realWorktree, realTemporaryDirectory] = yield* Effect.all(
        [fs.realPath(worktree), fs.realPath(os.tmpdir())],
        { concurrency: 1 },
      ).pipe(Effect.mapError((cause) => refuse(describe(cause))));
      return ChildProcess.make(
        sandboxExecutable,
        [...seatbeltArguments(realWorktree, realTemporaryDirectory), "--", ...argv],
        { cwd: worktree, env: pnpmDirectoriesIn(realWorktree), extendEnv: true },
      );
    });

    return SetupSandbox.of({ confine });
  }),
);
