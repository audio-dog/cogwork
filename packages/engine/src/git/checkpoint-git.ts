import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import type * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { describe } from "./platform-failure";
import { captureWith, timeoutMessage } from "./platform-subprocess";

export class CheckpointError extends Schema.TaggedError<CheckpointError, { readonly brand: unique symbol }>()(
  "CheckpointError",
  {
    reason: Schema.Literals(["timeout", "git-failed", "storage"]),
    message: Schema.String,
  },
) {}

export const storageFailure = (cause: PlatformError.PlatformError) =>
  new CheckpointError({ reason: "storage", message: describe(cause) });

const gitCommandDeadline = "5 minutes";

const transientRetries = { times: 2, schedule: Schedule.spaced("75 millis") };
const transientGitFailure =
  /unable to create [^\n]*\.lock['"]?: file exists|(?:unable to stat|lstat\(|error: open\()[^\n]+: no such file or directory/i;

// Git runs post-index-change and reference-transaction hooks also for a scratch index and a hidden ref.
// A split scratch index can expire the shared index files that the index of the person still uses.
// core.ignoreStat marks each added entry assume-unchanged, so a kept index would hide its later edits.
// Git's default fsync can leave an empty ref after a crash.
const captureSettings = [
  "core.hooksPath=/dev/null",
  "core.fsmonitor=false",
  "core.splitIndex=false",
  "splitIndex.sharedIndexExpire=never",
  "core.ignoreStat=false",
  "core.safecrlf=false",
  "core.quotePath=true",
  "core.fsync=objects,reference",
  "core.fsyncMethod=batch",
  "log.showSignature=false",
].flatMap((setting) => ["-c", setting]);

const captureEnvironment = {
  GIT_DIR: undefined,
  GIT_WORK_TREE: undefined,
  GIT_COMMON_DIR: undefined,
  GIT_INDEX_FILE: undefined,
  GIT_OBJECT_DIRECTORY: undefined,
  GIT_ALTERNATE_OBJECT_DIRECTORIES: undefined,
  GIT_AUTHOR_NAME: "Cogwork",
  GIT_AUTHOR_EMAIL: "cogwork@users.noreply.github.com",
  GIT_COMMITTER_NAME: "Cogwork",
  GIT_COMMITTER_EMAIL: "cogwork@users.noreply.github.com",
};

export type GitEnvironment = Readonly<Record<string, string>>;

export interface GitOptions {
  readonly env?: GitEnvironment;
  readonly stdin?: string;
  readonly successfulExitCodes?: ReadonlyArray<number>;
  readonly maxStdoutBytes?: number;
}

export interface CheckpointGitService {
  readonly run: (
    cwd: string,
    args: ReadonlyArray<string>,
    options?: GitOptions,
  ) => Effect.Effect<{ readonly stdout: string; readonly stdoutBytes: number }, CheckpointError>;
}

export const make = Effect.gen(function* () {
  const capture = captureWith(yield* ChildProcessSpawner);
  return {
    run: (cwd, args, { env, stdin, successfulExitCodes = [0], maxStdoutBytes } = {}) => {
      const command = `git ${args.join(" ")}`;
      const fail = (message: string) =>
        new CheckpointError({ reason: "git-failed", message: `${command}: ${message}` });
      return capture(
        ChildProcess.make("git", [...captureSettings, ...args], {
          cwd,
          env: { ...captureEnvironment, ...env },
          extendEnv: true,
          stdin: stdin === undefined ? "ignore" : Stream.encodeText(Stream.make(stdin)),
          forceKillAfter: "1 second",
        }),
        maxStdoutBytes,
      ).pipe(
        Effect.mapError((cause) => fail(describe(cause))),
        Effect.timeoutOrElse({
          duration: gitCommandDeadline,
          orElse: () =>
            new CheckpointError({ reason: "timeout", message: timeoutMessage(command, gitCommandDeadline) }),
        }),
        Effect.repeat({
          ...transientRetries,
          while: ({ exitCode, stderr }) =>
            !successfulExitCodes.includes(exitCode) && transientGitFailure.test(stderr),
        }),
        Effect.filterOrFail(
          ({ exitCode }) => successfulExitCodes.includes(exitCode),
          ({ exitCode, stderr }) => fail(stderr.trim() || `exited with code ${exitCode}`),
        ),
      );
    },
  } satisfies CheckpointGitService;
});

export class CheckpointGit extends Context.Service<CheckpointGit, CheckpointGitService>()(
  "@cogwork/engine/git/checkpoint-git/CheckpointGit",
) {}

export const layer = Layer.effect(CheckpointGit, make);

// A timeout says nothing about the Repository, so it must not read as the answer of a failed command.
export const isGitFailure = ({ reason }: CheckpointError) => reason === "git-failed";

export const isAtOrBelow = (entry: string, folder: string) =>
  entry === folder || entry.startsWith(`${folder}/`);

export const nulSeparated = (stdout: string) => stdout.split("\0").filter(Boolean);

export const ignoredPaths = Effect.fn("CheckpointGit.ignoredPaths")(function* (
  git: CheckpointGitService,
  repository: string,
  paths: ReadonlyArray<string>,
) {
  if (paths.length === 0) return new Set<string>();
  // check-ignore reads a leading ":" as pathspec magic, and the prefix prevents it.
  const { stdout } = yield* git.run(repository, ["check-ignore", "--no-index", "-z", "--stdin"], {
    stdin: paths.map((entry) => `./${entry}\0`).join(""),
    successfulExitCodes: [0, 1],
  });
  return new Set(nulSeparated(stdout).map((entry) => entry.slice(2)));
});
