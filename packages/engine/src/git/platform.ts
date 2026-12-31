import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as ChildProcess from "effect/process/ChildProcess";
import { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";

import * as ContextFs from "../context-fs";
import * as Git from "./git";
import {
  decodeOperationRecord,
  encodeOperationRecord,
  gitOperationMarkers,
  operationRecordKey,
} from "./git-operation-record";
import { parseDivergence, parseRefObjects, parseWorktrees } from "./git-output";
import { describe, recoverNotFound } from "./platform-failure";
import { seatbeltSetupSandboxLayer } from "./platform-setup-sandbox";
import { captureWith, timeoutMessage } from "./platform-subprocess";
import { worktreeFsLayer } from "./platform-worktree-fs";
import * as Worktree from "./worktree";

const refWithObject = (objects: ReadonlyMap<string, string>, ref: string) => {
  const objectId = objects.get(ref);
  return objectId ? [[ref, objectId] as const] : [];
};

const gitCommandDeadline = "5 minutes";

export const gitLayer = Layer.effect(
  Git.Git,
  Effect.gen(function* () {
    const capture = captureWith(yield* ChildProcessSpawner);
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    const runGit = (
      cwd: string,
      args: ReadonlyArray<string>,
      successfulExitCodes: ReadonlyArray<number> = [0],
    ) => {
      const command = `git ${args.join(" ")}`;
      const fail = (message: string) => new Git.GitError({ command, message, retryable: true });
      return capture(ChildProcess.make("git", [...args], { cwd })).pipe(
        Effect.mapError((cause) => fail(describe(cause))),
        Effect.timeoutOrElse({
          duration: gitCommandDeadline,
          orElse: () =>
            new Git.GitError({
              command,
              message: timeoutMessage(command, gitCommandDeadline),
              reason: "timeout",
              retryable: true,
            }),
        }),
        Effect.filterOrFail(
          (result) => successfulExitCodes.includes(result.exitCode),
          (result) => fail(result.stderr.trim() || `exited with code ${result.exitCode}`),
        ),
        Effect.map((result) => result.stdout),
      );
    };

    const trackingRef = ({ remote, branch }: Git.BranchPush) => `refs/remotes/${remote}/${branch}`;

    const pushThenTrack = Effect.fn("Git.pushThenTrack")(function* (
      push: Git.BranchPush,
      options: ReadonlyArray<string>,
    ) {
      const branchRef = `refs/heads/${push.branch}`;
      const head = (yield* runGit(push.repoPath, ["rev-parse", "--verify", branchRef])).trim();
      yield* runGit(push.repoPath, ["push", ...options, push.remoteUrl, `${head}:${branchRef}`]);
      yield* runGit(push.repoPath, ["update-ref", trackingRef(push), head]);
    });

    // During a rebase or a bisect, `git worktree list` gives no branch for the worktree that uses it.
    const branchInUse = (branch: string, error: Git.GitError) =>
      new Git.GitError({
        command: error.command,
        message: `Another worktree uses branch ${branch}, and a rebase or a bisect can be in progress there. Finish it first. ${error.message}`,
        retryable: true,
      });

    const staleLease = (branch: string, error: Git.GitError) =>
      new Git.GitError({
        command: error.command,
        message: `the remote branch ${branch} has a commit that the last fetch did not see, so the force push would delete it. Fetch the branch and read that commit before you push again.`,
        retryable: false,
      });

    const unseenRemoteTip = (branch: string, tip: string) =>
      new Git.GitError({
        command: "git rev-list",
        message: `the remote branch ${branch} has commit ${tip} that this branch never held, so the force push would delete it. Merge or rebase onto that commit before you push again.`,
        retryable: false,
      });

    const requireRemoteTipHeld = (push: Git.BranchPush, tip: string) =>
      runGit(push.repoPath, ["log", "--walk-reflogs", "--format=%H", `refs/heads/${push.branch}`]).pipe(
        Effect.flatMap((held) =>
          runGit(push.repoPath, ["rev-list", "-n", "1", tip, "--not", ...held.split("\n").filter(Boolean)]),
        ),
        Effect.filterOrFail(
          (unheld) => unheld.trim() === "",
          () => unseenRemoteTip(push.branch, tip),
        ),
      );

    const gitPath = (worktreePath: string, statePath: string) =>
      runGit(worktreePath, ["rev-parse", "--git-path", statePath]).pipe(
        Effect.map((value) => path.resolve(worktreePath, value.trim())),
      );

    const gitPathFailure = (statePath: string) => (cause: PlatformError.PlatformError) =>
      new Git.GitError({
        command: `git rev-parse --git-path ${statePath}`,
        message: describe(cause),
        retryable: true,
      });

    const readGitPathWith = <A>(
      worktreePath: string,
      statePath: string,
      read: (resolved: string) => Effect.Effect<A, PlatformError.PlatformError>,
      missing: Effect.Effect<A>,
    ) =>
      gitPath(worktreePath, statePath).pipe(
        Effect.flatMap(read),
        Effect.catchTag("PlatformError", recoverNotFound(missing, gitPathFailure(statePath))),
      );

    const gitPathExists = (worktreePath: string, statePath: string) =>
      readGitPathWith(worktreePath, statePath, (resolved) => fs.exists(resolved), Effect.succeed(false));

    const readGitPath = (worktreePath: string, statePath: string) =>
      readGitPathWith(worktreePath, statePath, (resolved) => fs.readFileString(resolved), Effect.succeed(""));

    const operationIdentity = (worktreePath: string, identityPaths: ReadonlyArray<string>) =>
      Effect.forEach(identityPaths, (identityPath) => readGitPath(worktreePath, identityPath), {
        concurrency: 1,
      }).pipe(
        Effect.map((contents) =>
          contents.flatMap((content) => content.split(/\s+/).filter(Boolean)).join(","),
        ),
      );

    const operationInProgress = Effect.fn("Git.operationInProgress")(function* (worktreePath: string) {
      const found = yield* Effect.findFirst(gitOperationMarkers, ({ marker }) =>
        gitPathExists(worktreePath, marker),
      );
      if (Option.isNone(found)) return Option.none();
      const { operation, identityPaths } = found.value;
      const identity = yield* operationIdentity(worktreePath, identityPaths);
      const head = yield* runGit(worktreePath, ["rev-parse", "--verify", "HEAD"]).pipe(
        Effect.map((stdout) => stdout.trim()),
      );
      const unmergedPaths = yield* runGit(worktreePath, ["diff", "--name-only", "--diff-filter=U"]).pipe(
        Effect.map((stdout) => stdout.split("\n").filter(Boolean)),
      );
      return Option.some({ operation, identity, head, unmergedPaths } satisfies Git.GitOperationInProgress);
    }, Effect.map(Option.getOrNull));

    const operationRecordFile = (worktreePath: string) =>
      runGit(worktreePath, ["rev-parse", "--git-path", "config.worktree"]).pipe(
        Effect.map((stdout) => stdout.trim()),
      );

    const recordedOperation = (worktreePath: string) =>
      operationRecordFile(worktreePath).pipe(
        Effect.flatMap((file) =>
          runGit(worktreePath, ["config", "--file", file, "--get", operationRecordKey], [0, 1]),
        ),
        Effect.map(decodeOperationRecord),
      );

    const recordOperation = (worktreePath: string, operation: Git.GitOperationRecord | null) =>
      operationRecordFile(worktreePath).pipe(
        Effect.flatMap((file) =>
          operation === null
            ? runGit(worktreePath, ["config", "--file", file, "--unset-all", operationRecordKey], [0, 5])
            : runGit(worktreePath, [
                "config",
                "--file",
                file,
                operationRecordKey,
                encodeOperationRecord(operation),
              ]),
        ),
        Effect.asVoid,
      );

    const reconcileConfirmedMissingBranches = Effect.fn("Git.reconcileConfirmedMissingBranches")(function* (
      repoPath: string,
      remote: string,
      branches: readonly [string, ...ReadonlyArray<string>],
    ) {
      const branchRefs = branches.map((branch) => `refs/heads/${branch}`);
      const trackingRefs = branches.map((branch) => `refs/remotes/${remote}/${branch}`);
      const trackingObjects = yield* runGit(repoPath, [
        "for-each-ref",
        "--format=%(objectname)%09%(refname)",
        ...trackingRefs,
      ]).pipe(
        Effect.map(parseRefObjects),
        Effect.orElseSucceed(() => new Map<string, string>()),
      );
      const advertisedOutput = yield* runGit(repoPath, ["ls-remote", "--heads", remote, ...branchRefs]);
      const advertisedRefs = new Set(parseRefObjects(advertisedOutput).keys());
      const missingBranches = branches.filter((branch) => !advertisedRefs.has(`refs/heads/${branch}`));
      const missingTrackingRefs = missingBranches.flatMap((branch) =>
        refWithObject(trackingObjects, `refs/remotes/${remote}/${branch}`),
      );
      yield* Effect.forEach(
        missingTrackingRefs,
        ([trackingRef, objectId]) => runGit(repoPath, ["update-ref", "-d", trackingRef, objectId]),
        { discard: true, concurrency: 1 },
      ).pipe(Effect.ignore);
      return missingBranches;
    });

    const pruneWorktrees = (repoPath: string) => runGit(repoPath, ["worktree", "prune"]).pipe(Effect.ignore);

    return Git.withTransitionLogging({
      fetch: Effect.fn("Git.fetch")(function* (repoPath, remote, options) {
        if (!options) return yield* runGit(repoPath, ["fetch", "--prune", remote]);
        const refspecs = options.branches.map(
          (branch) => `+refs/heads/${branch}:refs/remotes/${remote}/${branch}`,
        );
        return yield* runGit(repoPath, ["fetch", "--no-tags", remote, ...refspecs]).pipe(
          Effect.catch((failure) =>
            Effect.matchEffect(reconcileConfirmedMissingBranches(repoPath, remote, options.branches), {
              onFailure: () => Effect.fail(failure),
              onSuccess: (missingBranches) =>
                Effect.fail(
                  new Git.GitError({
                    command: failure.command,
                    message: failure.message,
                    retryable: failure.retryable,
                    reason: failure.reason,
                    missingBranches: missingBranches.length > 0 ? missingBranches : undefined,
                  }),
                ),
            }),
          ),
        );
      }),
      remoteBranchExists: (repoPath, remote, branch) =>
        runGit(repoPath, ["rev-parse", "--verify", "--quiet", `refs/remotes/${remote}/${branch}`]).pipe(
          Effect.as(true),
          Effect.catchIf(
            (error) => error.reason !== "timeout",
            () => Effect.succeed(false),
          ),
        ),
      addWorktree: ({ repoPath, worktreePath, branch, startPoint }) =>
        runGit(repoPath, ["worktree", "add", "-B", branch, worktreePath, startPoint]).pipe(
          Effect.mapError((error) =>
            error.message.includes("already used by worktree") ? branchInUse(branch, error) : error,
          ),
          Effect.asVoid,
        ),
      removeWorktree: (repoPath, worktreePath, force) =>
        runGit(repoPath, ["worktree", "remove", ...(force ? ["--force"] : []), worktreePath]).pipe(
          Effect.onError(() => pruneWorktrees(repoPath)),
          Effect.andThen(pruneWorktrees(repoPath)),
          Effect.asVoid,
        ),
      listWorktrees: (repoPath) =>
        runGit(repoPath, ["worktree", "list", "--porcelain", "-z"]).pipe(
          Effect.map(parseWorktrees),
          Effect.tap(({ hasPrunable }) => (hasPrunable ? pruneWorktrees(repoPath) : Effect.void)),
          Effect.map(({ entries }) => entries),
        ),
      localBranchExists: (repoPath, branch) =>
        runGit(repoPath, ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`], [0, 1]).pipe(
          Effect.map((stdout) => stdout.trim() !== ""),
        ),
      deleteBranch: (repoPath, branch) =>
        runGit(repoPath, ["branch", "-D", "--", branch]).pipe(Effect.asVoid),
      fastForward: (worktreePath, remote, branch) =>
        runGit(worktreePath, ["merge", "--ff-only", `${remote}/${branch}`]).pipe(Effect.asVoid),
      divergence: (worktreePath, remote, baseBranch, head = { branch: baseBranch }) => {
        const headRef = head.remote ? `${head.remote}/${head.branch}` : `refs/heads/${head.branch}`;
        const range = `${remote}/${baseBranch}...${headRef}`;
        return runGit(worktreePath, ["rev-list", "--left-right", "--count", range]).pipe(
          Effect.flatMap((stdout) =>
            Option.match(Option.fromNullishOr(parseDivergence(stdout)), {
              onNone: () =>
                new Git.GitError({
                  command: `rev-list --left-right --count ${range}`,
                  message: `unreadable divergence output "${stdout.trim()}"`,
                  retryable: true,
                }),
              onSome: Effect.succeed,
            }),
          ),
        );
      },
      mergeBase: (repoPath, remote, baseBranch, branch) =>
        runGit(repoPath, ["merge-base", `${remote}/${baseBranch}`, `refs/heads/${branch}`]).pipe(
          Effect.map((stdout) => stdout.trim()),
        ),
      operationInProgress,
      recordedOperation,
      recordOperation,
      rebase: (worktreePath, remote, branch) =>
        runGit(worktreePath, ["rebase", "--fork-point", `${remote}/${branch}`, branch]).pipe(
          Effect.onError(() => Effect.ignore(runGit(worktreePath, ["rebase", "--abort"]))),
          Effect.asVoid,
        ),
      remoteUrl: (repoPath, remote) =>
        runGit(repoPath, ["config", "--local", "--get", `remote.${remote}.url`]).pipe(
          Effect.map((value) => value.trim()),
        ),
      blockPush: (worktreePath, remote) =>
        runGit(worktreePath, ["config", "extensions.worktreeConfig", "true"]).pipe(
          Effect.andThen(
            runGit(worktreePath, [
              "config",
              "--worktree",
              `remote.${remote}.pushurl`,
              "cogwork-invalid://engine-owned-push",
            ]),
          ),
          Effect.asVoid,
        ),
      allowPush: (worktreePath, remote) =>
        runGit(worktreePath, ["config", "extensions.worktreeConfig", "true"]).pipe(
          Effect.andThen(
            runGit(worktreePath, ["config", "--worktree", "--unset-all", `remote.${remote}.pushurl`], [0, 5]),
          ),
          Effect.asVoid,
        ),
      pushBranch: (push) => pushThenTrack(push, []),
      forcePushBranch: (push) =>
        runGit(push.repoPath, ["rev-parse", "--verify", "--quiet", trackingRef(push)], [0, 1]).pipe(
          Effect.map((fetched) => fetched.trim()),
          Effect.tap((tip) => (tip === "" ? Effect.void : requireRemoteTipHeld(push, tip))),
          Effect.flatMap((tip) =>
            pushThenTrack(push, [`--force-with-lease=refs/heads/${push.branch}:${tip}`]),
          ),
          Effect.mapError((error) =>
            error.message.includes("stale info") ? staleLease(push.branch, error) : error,
          ),
        ),
    } satisfies Git.GitService);
  }),
);

export const contextFsLayer = Layer.effect(
  ContextFs.ContextFs,
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;

    const fail = (operation: string) => (cause: unknown) =>
      new ContextFs.ContextFsError({ operation, message: describe(cause), retryable: true });

    const isFile = (entryPath: string) =>
      fs.stat(entryPath).pipe(
        Effect.map((info) => info.type === "File"),
        Effect.catch(recoverNotFound(Effect.succeed(false), fail(`stat context entry ${entryPath}`))),
      );

    const readFiles = (target: string, options?: { readonly recursive?: boolean }) =>
      Effect.catch(
        fs.readDirectory(target, options),
        recoverNotFound(Effect.succeed([]), fail(`read files ${target}`)),
      ).pipe(
        Effect.flatMap((entries) => Effect.filter(entries, (entry) => isFile(path.join(target, entry)))),
      );

    return {
      directoryExists: (target) =>
        fs.stat(target).pipe(
          Effect.map((info) => info.type === "Directory"),
          Effect.catch(recoverNotFound(Effect.succeed(false), fail(`stat directory ${target}`))),
        ),
      readFile: (target) =>
        fs
          .readFileString(target)
          .pipe(Effect.catch(recoverNotFound(Effect.succeed(null), fail(`read ${target}`)))),
      readDirectory: readFiles,
      writeFile: (target, content) =>
        fs
          .remove(target, { force: true })
          .pipe(
            Effect.andThen(fs.makeDirectory(path.dirname(target), { recursive: true })),
            Effect.andThen(fs.writeFileString(target, content)),
            Effect.mapError(fail(`write ${target}`)),
          ),
      copyDirectory: (source, dest) =>
        fs
          .remove(dest, { recursive: true, force: true })
          .pipe(
            Effect.andThen(fs.makeDirectory(path.dirname(dest), { recursive: true })),
            Effect.andThen(fs.copy(source, dest, { overwrite: true })),
            Effect.mapError(fail(`copy ${source} to ${dest}`)),
          ),
      removeDirectory: (target) =>
        fs.remove(target, { recursive: true, force: true }).pipe(Effect.mapError(fail(`remove ${target}`))),
    } satisfies ContextFs.ContextFsService;
  }),
);

const confinedWorktreeFsLayer = (daemonSocketPath: string) =>
  worktreeFsLayer.pipe(Layer.provide(seatbeltSetupSandboxLayer(daemonSocketPath)));

export const worktreeManagerLayer = (daemonSocketPath: string) =>
  Worktree.managerLayer.pipe(
    Layer.provide(Layer.mergeAll(gitLayer, confinedWorktreeFsLayer(daemonSocketPath))),
  );
