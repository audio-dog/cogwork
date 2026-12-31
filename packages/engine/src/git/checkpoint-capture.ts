import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import type * as PlatformError from "effect/PlatformError";
import * as Predicate from "effect/Predicate";
import * as RcMap from "effect/RcMap";
import type * as Result from "effect/Result";
import * as Semaphore from "effect/Semaphore";

import {
  headMark,
  writeStartCommit,
  readHeadMoves,
  readPreviousCheckpoint,
} from "./checkpoint-branch-switch";
import {
  CheckpointError,
  CheckpointGit,
  type GitEnvironment,
  ignoredPaths,
  layer as checkpointGitLayer,
  nulSeparated,
} from "./checkpoint-git";
import { CheckpointIndex, layer as checkpointIndexLayer, StaleKeptIndex } from "./checkpoint-index";
import { describe } from "./platform-failure";

const capturesAtTheSameTime = 6;

export type CheckpointRef = `refs/cogwork/checkpoints/${string}`;

export interface CaptureFolderInput {
  readonly repositories: ReadonlyArray<string>;
  readonly ref: CheckpointRef;
  readonly previousRef?: CheckpointRef | undefined;
  readonly limit?: Duration.Duration;
}

export interface Checkpoint {
  readonly ref: CheckpointRef;
  readonly commit: string;
}

export interface RepositoryCheckpoint {
  readonly repository: string;
  readonly result: Result.Result<Checkpoint, CheckpointError>;
}

export interface CheckpointCaptureService {
  readonly captureFolder: (input: CaptureFolderInput) => Effect.Effect<ReadonlyArray<RepositoryCheckpoint>>;
}

interface PrivateStore {
  readonly folder: string;
  readonly indexFile: string;
  readonly env: GitEnvironment;
}

const storageFailure = (cause: PlatformError.PlatformError) =>
  new CheckpointError({ reason: "storage", message: describe(cause) });

const gitQuoted = (value: string) => `"${value.replaceAll(/["\\]/g, "\\$&")}"`;

const excluding = (paths: ReadonlyArray<string>) => paths.map((entry) => `:(exclude,literal)${entry}`);

export const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const git = yield* CheckpointGit;
  const keptIndexes = yield* CheckpointIndex;
  const captureLocks = yield* RcMap.make({ lookup: (_repository: string) => Semaphore.make(1) });

  const openRepository = Effect.fn("CheckpointCapture.openRepository")(function* (repository: string) {
    const { stdout } = yield* git.run(
      repository,
      [
        "rev-parse",
        "--path-format=absolute",
        "--git-common-dir",
        "--git-path",
        "index",
        "--show-prefix",
        "--verify",
        "--quiet",
        "HEAD",
      ],
      { successfulExitCodes: [0, 1] },
    );
    const [commonDir = "", personIndex = "", prefix = "", head] = stdout.trimEnd().split("\n");
    if (prefix !== "") {
      return yield* new CheckpointError({
        reason: "git-failed",
        message: `${repository} is not the root of a Repository`,
      });
    }
    return { commonDir, personIndex, head };
  });

  const submodulePaths = (repository: string) =>
    git
      .run(repository, [
        "config",
        "--file",
        path.join(repository, ".gitmodules"),
        "--null",
        "--get-regexp",
        "^submodule\\..*\\.path$",
      ])
      .pipe(
        Effect.map(({ stdout }) => nulSeparated(stdout).map((entry) => entry.slice(entry.indexOf("\n") + 1))),
        Effect.orElseSucceed((): ReadonlyArray<string> => []),
      );

  const realPath = (folder: string) => fs.realPath(folder).pipe(Effect.orElseSucceed(() => folder));

  const nestedRepositoriesOf = Effect.fn("CheckpointCapture.nestedRepositoriesOf")(function* (
    repository: string,
    repositories: ReadonlyArray<string>,
  ) {
    const root = yield* realPath(repository);
    const inside = (yield* Effect.forEach(repositories, realPath, { concurrency: 16 }))
      .filter((other) => other.startsWith(`${root}/`))
      .map((other) => path.relative(root, other));
    if (inside.length === 0) return [];
    const outermost = inside.filter((entry) => !inside.some((other) => entry.startsWith(`${other}/`)));
    const submodules = new Set(yield* submodulePaths(repository));
    const nested = outermost.filter((entry) => !submodules.has(entry));
    // git add refuses a pathspec that names an ignored folder, and it skips that folder without one.
    const ignored = yield* ignoredPaths(git, repository, nested);
    return nested.filter((entry) => !ignored.has(entry));
  });

  const removePrivateFolder = (folder: string) =>
    fs
      .remove(folder, { recursive: true, force: true })
      .pipe(
        Effect.catch((cause) =>
          Effect.logWarning("could not remove the private objects of a checkpoint", { cause }),
        ),
      );

  const openPrivateStore = Effect.fn("CheckpointCapture.openPrivateStore")(function* (commonDir: string) {
    const objects = path.join(commonDir, "objects");
    // git prune removes a folder with this prefix when a crash leaves it.
    const folder = yield* Effect.acquireRelease(
      fs.makeTempDirectory({ directory: objects, prefix: "tmp_objdir-cogwork-checkpoint-" }),
      removePrivateFolder,
    ).pipe(Effect.mapError(storageFailure));
    const indexFile = path.join(folder, "index");
    return {
      folder,
      indexFile,
      env: {
        GIT_INDEX_FILE: indexFile,
        GIT_OBJECT_DIRECTORY: folder,
        GIT_ALTERNATE_OBJECT_DIRECTORIES: gitQuoted(objects),
        // A filter of the person must not write a ref to an object of this folder.
        GIT_QUARANTINE_PATH: folder,
      },
    } satisfies PrivateStore;
  });

  const forgetFlags = Effect.fn("CheckpointCapture.forgetFlags")(function* (
    repository: string,
    { env }: PrivateStore,
  ) {
    const { stdout } = yield* git.run(repository, ["ls-files", "--stage", "-v", "-z"], { env });
    const flagged = nulSeparated(stdout).filter((entry) => /^[a-zS] /.test(entry));
    if (flagged.length === 0) return;
    yield* git.run(repository, ["update-index", "-z", "--index-info"], {
      stdin: flagged.map((entry) => `${entry.slice(2)}\0`).join(""),
      env,
    });
  });

  const copyIndexOfPerson = Effect.fn("CheckpointCapture.copyIndexOfPerson")(function* (
    repository: string,
    personIndex: string,
    head: string,
    store: PrivateStore,
  ) {
    const { mtime } = yield* fs.stat(personIndex);
    const modifiedAt = yield* Effect.fromOption(mtime);
    yield* fs.copyFile(personIndex, store.indexFile);
    yield* git.run(repository, ["read-tree", "--reset", head], { env: store.env });
    yield* forgetFlags(repository, store);
    // Git rehashes a file that is not older than the index, so the copy must not be newer than its source.
    const seconds = Math.floor((modifiedAt.getTime() - 1) / 1000);
    yield* fs.utimes(store.indexFile, seconds, seconds);
  });

  const readHeadIntoIndex = Effect.fn("CheckpointCapture.readHeadIntoIndex")(function* (
    repository: string,
    head: string,
    { indexFile, env }: PrivateStore,
  ) {
    yield* fs.remove(indexFile, { force: true }).pipe(Effect.mapError(storageFailure));
    yield* git.run(repository, ["read-tree", head], { env });
  });

  const addFiles = (
    repository: string,
    excluded: ReadonlyArray<string>,
    env: GitEnvironment,
    options: { readonly skipUnreadable: boolean },
  ) => {
    const [flags, successfulExitCodes] = options.skipUnreadable ? [["--ignore-errors"], [0, 1]] : [[], [0]];
    return git.run(repository, ["add", "-A", ...flags, "--", ".", ...excluding(excluded)], {
      env,
      successfulExitCodes,
    });
  };

  const repositoriesWithNoCommit = Effect.fn("CheckpointCapture.repositoriesWithNoCommit")(function* (
    repository: string,
    env: GitEnvironment,
  ) {
    const { stdout } = yield* git.run(repository, ["ls-files", "--others", "--exclude-standard", "-z"], {
      env,
    });
    const folders = nulSeparated(stdout).filter((entry) => entry.endsWith("/"));
    return yield* Effect.filter(folders, (folder) =>
      git
        .run(path.join(repository, folder), ["rev-parse", "--verify", "--quiet", "HEAD"])
        .pipe(Effect.isFailure),
    );
  });

  const recoverAdd = Effect.fn("CheckpointCapture.recoverAdd")(function* (
    repository: string,
    nested: ReadonlyArray<string>,
    env: GitEnvironment,
    keptTree: Option.Option<string>,
  ) {
    // Recovery keeps the entry of an unreadable file, and that entry must be the one of HEAD.
    if (Option.isSome(keptTree)) return yield* new StaleKeptIndex();
    const empty = yield* repositoriesWithNoCommit(repository, env);
    yield* addFiles(repository, [...nested, ...empty], env, { skipUnreadable: true });
  });

  const moveObjects = Effect.fn("CheckpointCapture.moveObjects")(function* (from: string, to: string) {
    yield* fs.makeDirectory(to, { recursive: true });
    // Git finds a pack by its .idx file, so that file comes last.
    const names = (yield* fs.readDirectory(from)).toSorted(
      (left, right) => Number(left.endsWith(".idx")) - Number(right.endsWith(".idx")),
    );
    yield* Effect.forEach(names, (name) => fs.rename(path.join(from, name), path.join(to, name)), {
      discard: true,
      concurrency: 1,
    }).pipe(Effect.uninterruptible);
  });

  // The rename of a folder keeps the mode that Git gave it, and it fails when the folder is there.
  const publishObjectFolder = (from: string, to: string) =>
    fs.rename(from, to).pipe(Effect.catch(() => moveObjects(from, to)));

  const publishObjects = Effect.fn("CheckpointCapture.publishObjects")(function* (
    commonDir: string,
    { folder }: PrivateStore,
  ) {
    const names = yield* fs.readDirectory(folder);
    yield* Effect.forEach(
      names.filter((name) => /^(?:pack|[0-9a-f]{2})$/.test(name)),
      (name) => publishObjectFolder(path.join(folder, name), path.join(commonDir, "objects", name)),
      { discard: true, concurrency: 16 },
    );
  }, Effect.mapError(storageFailure));

  const prepareOnce = Effect.fn("CheckpointCapture.prepareOnce")(function* (
    repository: string,
    { repositories, ref, previousRef }: CaptureFolderInput,
  ) {
    const { commonDir, personIndex, head } = yield* openRepository(repository);
    const [moves, key, nested, previous] = yield* Effect.all(
      [
        head === undefined ? Effect.succeed([]) : readHeadMoves(git, repository),
        keptIndexes.locate(repository, commonDir, ref),
        nestedRepositoriesOf(repository, repositories),
        previousRef === undefined ? Effect.succeedNone : readPreviousCheckpoint(git, repository, previousRef),
      ],
      { concurrency: "unbounded" },
    );
    const store = yield* openPrivateStore(commonDir);
    const { env, indexFile } = store;

    const keptTree =
      head !== undefined
        ? yield* keptIndexes.claim({ key, head, nestedRepositories: nested, indexFile, env })
        : Option.none<string>();
    if (head !== undefined && Option.isNone(keptTree)) {
      yield* copyIndexOfPerson(repository, personIndex, head, store).pipe(
        Effect.catch(() => readHeadIntoIndex(repository, head, store)),
      );
    }

    yield* addFiles(repository, nested, env, { skipUnreadable: false }).pipe(
      Effect.catchIf(
        ({ reason }) => reason === "git-failed",
        () => recoverAdd(repository, nested, env, keptTree),
      ),
    );
    const tree = (yield* git.run(repository, ["write-tree"], { env })).stdout.trim();
    const isStale =
      Option.isSome(keptTree) &&
      (yield* keptIndexes.attributesChanged(repository, keptTree.value, tree, env));
    if (isStale) return yield* new StaleKeptIndex();

    const startCommit = Option.isNone(previous)
      ? Option.none<string>()
      : yield* writeStartCommit(git, {
          repository,
          previous: previous.value,
          moves,
          env: { ...env, GIT_INDEX_FILE: path.join(store.folder, "start-index") },
        });
    const parents = [...(head === undefined ? [] : [head]), ...Option.toArray(startCommit)];
    const message = `cogwork checkpoint ${ref}${headMark(moves, head)}`;
    const { stdout: commit } = yield* git.run(
      repository,
      ["commit-tree", tree, ...parents.flatMap((parent) => ["-p", parent]), "-m", message],
      {
        env,
      },
    );
    yield* publishObjects(commonDir, store);
    return { commit: commit.trim(), tree, indexFile, keptIndexKey: head === undefined ? null : key };
  });

  const prepare = Effect.fn("CheckpointCapture.prepare")(function* (
    repository: string,
    input: CaptureFolderInput,
    slots: Semaphore.Semaphore,
  ) {
    const lock = yield* RcMap.get(captureLocks, repository);
    yield* Semaphore.takeScoped(lock, 1);
    yield* Semaphore.takeScoped(slots, 1);
    // The first try takes the kept index away, so the second one starts with none.
    return yield* prepareOnce(repository, input).pipe(
      Effect.retry({ times: 1, while: Predicate.isTagged("StaleKeptIndex") }),
      Effect.catchTag("StaleKeptIndex", (error) => Effect.die(error)),
    );
  });

  const captureRepository = Effect.fn("CheckpointCapture.captureRepository")(function* (
    repository: string,
    input: CaptureFolderInput,
    slots: Semaphore.Semaphore,
  ) {
    const { limit = Duration.infinity, ref } = input;
    // The limit ends before the ref: a capture that reports a timeout must not have written it.
    const { commit, tree, indexFile, keptIndexKey } = yield* prepare(repository, input, slots).pipe(
      Effect.timeoutOrElse({
        duration: limit,
        orElse: () =>
          new CheckpointError({
            reason: "timeout",
            message: `the checkpoint of ${repository} passed its limit of ${Duration.format(limit)}`,
          }),
      }),
    );
    yield* git.run(repository, ["update-ref", ref, commit]);
    if (keptIndexKey !== null) yield* keptIndexes.keep(keptIndexKey, indexFile, tree);
    return { ref, commit } satisfies Checkpoint;
  }, Effect.scoped);

  const captureFolder = Effect.fn("CheckpointCapture.captureFolder")(function* (input: CaptureFolderInput) {
    const slots = yield* Semaphore.make(capturesAtTheSameTime);
    return yield* Effect.forEach(
      input.repositories,
      (repository) =>
        captureRepository(repository, input, slots).pipe(
          Effect.result,
          Effect.map((result) => ({ repository, result }) satisfies RepositoryCheckpoint),
        ),
      { concurrency: "unbounded" },
    );
  });

  return { captureFolder } satisfies CheckpointCaptureService;
});

export class CheckpointCapture extends Context.Service<CheckpointCapture, CheckpointCaptureService>()(
  "@cogwork/engine/git/checkpoint-capture/CheckpointCapture",
) {}

export const layer = Layer.effect(CheckpointCapture, make).pipe(
  Layer.provide(checkpointIndexLayer),
  Layer.provide(checkpointGitLayer),
);
