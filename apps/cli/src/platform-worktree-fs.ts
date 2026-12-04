import { WorktreeFs } from "@cogwork/engine";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";

import { describe, recoverNotFound } from "./platform-failure";
import { captureWith, timeoutMessage } from "./platform-subprocess";

const setupCommandDeadline = "30 minutes";

export const worktreeFsLayer = Layer.effect(
  WorktreeFs.WorktreeFs,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const capture = captureWith(yield* ChildProcessSpawner);

    const fail = (operation: string) => (cause: unknown) =>
      new WorktreeFs.WorktreeFsError({ operation, message: describe(cause), retryable: true });

    const isWithinRoot = (root: string, target: string) => {
      const relative = path.relative(root, target);
      return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
    };

    const resolveWithinRoot = (
      root: string,
      target: string,
      operation: string,
      resolveDirectory: Effect.Effect<string, PlatformError.PlatformError>,
    ) =>
      Effect.all([fs.realPath(root), resolveDirectory], { concurrency: 1 }).pipe(
        Effect.mapError(fail(`resolve ${target}`)),
        Effect.filterOrFail(
          ([realRoot, realDirectory]) => isWithinRoot(realRoot, realDirectory),
          () =>
            new WorktreeFs.WorktreeFsError({
              operation,
              message: `${target} resolves outside worktree root ${root}`,
              retryable: false,
            }),
        ),
        Effect.map(([, realDirectory]) => realDirectory),
      );

    const realPathOfDeepestExisting = (
      directory: string,
    ): Effect.Effect<string, PlatformError.PlatformError> => {
      const parent = path.dirname(directory);
      const resolved = fs.realPath(directory);
      if (parent === directory) return resolved;
      return resolved.pipe(
        Effect.catchReason("PlatformError", "NotFound", () => realPathOfDeepestExisting(parent)),
      );
    };

    const makeParentDirectories = (directory: string, operation: string) =>
      fs.makeDirectory(directory, { recursive: true }).pipe(Effect.mapError(fail(operation)));

    const replaceWithLink = (target: string, linkPath: string, operation: string) =>
      fs
        .remove(linkPath, { force: true })
        .pipe(Effect.andThen(fs.symlink(target, linkPath)), Effect.mapError(fail(operation)));

    const holdsGitEntry = (gitEntry: string) =>
      Effect.matchEffect(fs.stat(gitEntry), {
        onFailure: recoverNotFound(Effect.succeed(false), fail(`stat ${gitEntry}`)),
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

    return {
      linkFile: (root, target, linkPath) => {
        const parent = path.dirname(path.resolve(linkPath));
        const operation = `link ${linkPath}`;
        return resolveWithinRoot(root, linkPath, operation, realPathOfDeepestExisting(parent)).pipe(
          Effect.andThen(makeParentDirectories(parent, operation)),
          Effect.andThen(resolveWithinRoot(root, linkPath, operation, fs.realPath(parent))),
          Effect.flatMap((realParent) =>
            replaceWithLink(target, path.join(realParent, path.basename(linkPath)), operation),
          ),
        );
      },
      removeDebris: (root, target) =>
        resolveWithinRoot(root, target, `remove debris ${target}`, fs.realPath(path.dirname(target))).pipe(
          Effect.flatMap((realParent) => quarantineDebris(realParent, target)),
        ),
      runCommand: (cwd, command) =>
        capture(
          ChildProcess.make(command, {
            cwd,
            shell: true,
          }),
        ).pipe(
          Effect.mapError(fail(command)),
          Effect.timeoutOrElse({
            duration: setupCommandDeadline,
            orElse: () =>
              new WorktreeFs.WorktreeFsError({
                operation: command,
                message: timeoutMessage(command, setupCommandDeadline),
                retryable: true,
              }),
          }),
          Effect.flatMap((result) =>
            result.exitCode === 0
              ? Effect.void
              : new WorktreeFs.WorktreeFsError({
                  operation: command,
                  message:
                    result.stderr.trim() || result.stdout.trim() || `exited with code ${result.exitCode}`,
                  exitCode: result.exitCode,
                  output: `${result.stdout}${result.stderr}`,
                  retryable: true,
                }),
          ),
        ),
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
