import { WorktreeFs } from "@cogwork/engine";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import { identity } from "effect/Function";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import type * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";

import { describe, recoverNotFound } from "./platform-failure";
import { isNestedSandboxRefusal, nestedSandboxMessage, SetupSandbox } from "./platform-setup-sandbox";
import { captureWith, timeoutMessage } from "./platform-subprocess";

const setupCommandDeadline = "30 minutes";

interface CaptureResult {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
}

const linkScript = 'mkdir -p -- "$1" && rm -f -- "$2" && ln -s -- "$3" "$2"';

const retryableByReason = {
  AlreadyExists: false,
  BadArgument: false,
  BadResource: false,
  DirectoryNotEmpty: false,
  NotFound: false,
  PermissionDenied: false,
  Busy: true,
  InvalidData: true,
  TimedOut: true,
  UnexpectedEof: true,
  Unknown: true,
  WouldBlock: true,
  WriteZero: true,
} satisfies Record<PlatformError.PlatformError["reason"]["_tag"], boolean>;

export const worktreeFsLayer = Layer.effect(
  WorktreeFs.WorktreeFs,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const capture = captureWith(yield* ChildProcessSpawner);
    const sandbox = yield* SetupSandbox;

    const fail = (operation: string) => (cause: PlatformError.PlatformError) =>
      new WorktreeFs.WorktreeFsError({
        operation,
        message: describe(cause),
        retryable: retryableByReason[cause.reason._tag],
      });

    const isWithinRoot = (root: string, target: string) => {
      const relative = path.relative(root, target);
      const escapes = relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
      return !escapes;
    };

    const holdsGitEntry = (gitEntry: string) =>
      Effect.matchEffect(fs.stat(gitEntry), {
        onFailure: recoverNotFound(Effect.succeed(false), identity),
        onSuccess: () => Effect.succeed(true),
      });

    const inspectOrRestore = (quarantine: string, resolvedTarget: string) =>
      fs.stat(quarantine).pipe(
        Effect.flatMap((info) =>
          info.type === "Directory" ? holdsGitEntry(path.join(quarantine, ".git")) : Effect.succeed(false),
        ),
        Effect.onError(() => Effect.ignore(fs.rename(quarantine, resolvedTarget))),
      );

    const quarantineDebris = (realParent: string, target: string) => {
      const resolvedTarget = path.join(realParent, path.basename(target));
      const quarantine = `${resolvedTarget}.cogwork-debris-${SecureRandom.uuidV4Unsafe()}`;
      return fs.rename(resolvedTarget, quarantine).pipe(
        Effect.andThen(inspectOrRestore(quarantine, resolvedTarget)),
        Effect.flatMap((holdsRepository) =>
          holdsRepository
            ? Effect.as(fs.rename(quarantine, resolvedTarget), false)
            : Effect.as(fs.remove(quarantine, { recursive: true }), true),
        ),
        Effect.mapError(fail(`remove debris ${target}`)),
        Effect.uninterruptible,
      );
    };

    const exitFailure = (operation: string, result: CaptureResult) =>
      isNestedSandboxRefusal(result)
        ? new WorktreeFs.WorktreeFsError({
            operation,
            message: nestedSandboxMessage,
            exitCode: result.exitCode,
            retryable: false,
          })
        : new WorktreeFs.WorktreeFsError({
            operation,
            message: result.stderr.trim() || result.stdout.trim() || `exited with code ${result.exitCode}`,
            exitCode: result.exitCode,
            output: `${result.stdout}${result.stderr}`,
            retryable: false,
          });

    const captureAs = (operation: string) => (command: ChildProcess.Command) =>
      capture(command).pipe(Effect.mapError(fail(operation)));

    const runConfined = (operation: string, worktree: string, argv: readonly [string, ...Array<string>]) =>
      sandbox.confine(operation, worktree, argv).pipe(
        Effect.flatMap(captureAs(operation)),
        Effect.scoped,
        Effect.timeoutOrElse({
          duration: setupCommandDeadline,
          orElse: () =>
            new WorktreeFs.WorktreeFsError({
              operation,
              message: timeoutMessage(operation, setupCommandDeadline),
              retryable: true,
            }),
        }),
        Effect.flatMap((result) => (result.exitCode === 0 ? Effect.void : exitFailure(operation, result))),
      );

    return {
      linkFile: (root, target, linkPath) =>
        runConfined(`link ${linkPath}`, root, [
          "/bin/sh",
          "-c",
          linkScript,
          "sh",
          path.dirname(linkPath),
          linkPath,
          target,
        ]),
      removeDebris: (root, target) =>
        Effect.all([fs.realPath(root), fs.realPath(path.dirname(target))], { concurrency: 1 }).pipe(
          Effect.mapError(fail(`resolve ${target}`)),
          Effect.filterOrFail(
            ([realRoot, realParent]) => isWithinRoot(realRoot, realParent),
            () =>
              new WorktreeFs.WorktreeFsError({
                operation: `remove debris ${target}`,
                message: `${target} resolves outside worktree root ${root}`,
                retryable: false,
              }),
          ),
          Effect.flatMap(([, realParent]) => quarantineDebris(realParent, target)),
        ),
      runCommand: (cwd, command) => runConfined(command, cwd, ["/bin/sh", "-c", command]),
      stat: (target) =>
        fs.stat(target).pipe(
          Effect.map((info) =>
            Option.match(info.mtime, {
              onNone: () => null,
              onSome: (mtime) => ({ mtimeMillis: mtime.getTime() }),
            }),
          ),
          Effect.catch(recoverNotFound(Effect.succeed(null), fail(`stat ${target}`))),
        ),
    } satisfies WorktreeFs.WorktreeFsService;
  }),
);
