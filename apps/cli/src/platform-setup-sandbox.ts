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
  '(literal "/dev/dtracehelper")',
  '(literal "/dev/ptmx")',
  '(regex #"^/dev/fd/[0-9]+$")',
  '(regex #"^/dev/ttys[0-9]+$")',
];

export const seatbeltArguments = (worktree: string, home: string, temporaryDirectory: string) => {
  const writable = {
    WORKTREE: worktree,
    TEMPORARY: "/private/tmp",
    USER_TEMPORARY: temporaryDirectory,
    PNPM_HOME: `${home}/Library/pnpm`,
    PNPM_CACHE: `${home}/Library/Caches/pnpm`,
    PNPM_STATE: `${home}/.local/state/pnpm`,
  };
  const writableSubpaths = Object.keys(writable).map((name) => `(subpath (param "${name}"))`);
  const profile = [
    "(version 1)",
    "(allow default)",
    "(deny file-write*)",
    `(allow file-write* ${[...writableDevices, ...writableSubpaths].join(" ")})`,
    '(deny file-write* (subpath (param "WORKTREE_GIT")))',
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

    const refuse = (operation: string) => (message: string) =>
      new WorktreeFs.WorktreeFsError({ operation, message, retryable: false });

    const confine = Effect.fn("SetupSandbox.confine")(function* (
      operation: string,
      worktree: string,
      argv: readonly [string, ...Array<string>],
    ) {
      const available = yield* fs
        .exists(sandboxExecutable)
        .pipe(Effect.mapError((cause) => refuse(operation)(describe(cause))));
      if (!available) {
        return yield* refuse(operation)(
          `Worktree setup runs only in the macOS sandbox ${sandboxExecutable}, and this host does not have it`,
        );
      }
      const [realWorktree, realTemporaryDirectory] = yield* Effect.all(
        [fs.realPath(worktree), fs.realPath(os.tmpdir())],
        { concurrency: 1 },
      ).pipe(Effect.mapError((cause) => refuse(operation)(describe(cause))));
      return ChildProcess.make(
        sandboxExecutable,
        [...seatbeltArguments(realWorktree, os.homedir(), realTemporaryDirectory), "--", ...argv],
        { cwd: worktree },
      );
    });

    return SetupSandbox.of({ confine });
  }),
);
