import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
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
  isAtOrBelow,
  isGitFailure,
  layer as checkpointGitLayer,
  nulSeparated,
  storageFailure,
} from "./checkpoint-git";
import {
  CheckpointIndex,
  layer as checkpointIndexLayer,
  backdateIndex,
  type KeptIndexKey,
  StaleKeptIndex,
} from "./checkpoint-index";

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
        "--is-inside-work-tree",
        "--show-prefix",
        "--verify",
        "--quiet",
        "HEAD",
      ],
      { successfulExitCodes: [0, 1] },
    );
    const [commonDir = "", personIndex = "", insideWorkTree = "", prefix = "", head] = stdout
      .trimEnd()
      .split("\n");
    if (insideWorkTree !== "true" || prefix !== "") {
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
        Effect.catchIf(isGitFailure, () => Effect.succeed([])),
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
    const submodules = yield* submodulePaths(repository);
    const nested = outermost.filter(
      (entry) => !submodules.some((submodule) => isAtOrBelow(entry, submodule)),
    );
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
    const { stdout } = yield* git.run(repository, ["ls-files", "--stage", "-v"], { env });
    const flagged = stdout.split("\n").filter((entry) => /^[a-zS] /.test(entry));
    if (flagged.length === 0) return;
    yield* git.run(repository, ["update-index", "--index-info"], {
      stdin: flagged.map((entry) => `${entry.slice(2)}\n`).join(""),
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
    yield* backdateIndex(fs, store.indexFile, modifiedAt);
  });

  const readHeadIntoIndex = Effect.fn("CheckpointCapture.readHeadIntoIndex")(function* (
    repository: string,
    head: string,
    { indexFile, env }: PrivateStore,
  ) {
    yield* fs.remove(indexFile, { force: true }).pipe(Effect.mapError(storageFailure));
    yield* git.run(repository, ["read-tree", head], { env });
  });

  const fillIndex = Effect.fn("CheckpointCapture.fillIndex")(function* (
    key: KeptIndexKey,
    { personIndex, head }: { readonly personIndex: string; readonly head: string | undefined },
    nestedRepositories: ReadonlyArray<string>,
    store: PrivateStore,
  ) {
    if (head === undefined) return Option.none<string>();
    const { indexFile, env } = store;
    const keptTree = yield* keptIndexes.claim({ key, head, nestedRepositories, indexFile, env });
    if (Option.isSome(keptTree)) return keptTree;
    yield* copyIndexOfPerson(key.repository, personIndex, head, store).pipe(
      Effect.catch(() => readHeadIntoIndex(key.repository, head, store)),
    );
    return keptTree;
  });

  const repositoriesWithNoCommit = Effect.fn("CheckpointCapture.repositoriesWithNoCommit")(function* (
    repository: string,
    env: GitEnvironment,
  ) {
    const { stdout } = yield* git.run(repository, ["ls-files", "--others", "--exclude-standard", "-z"], {
      env,
    });
    const folders = nulSeparated(stdout).filter((entry) => entry.endsWith("/"));
    return yield* Effect.filter(folders, (folder) =>
      git.run(path.join(repository, folder), ["rev-parse", "--verify", "--quiet", "HEAD"]).pipe(
        Effect.as(false),
        Effect.catchIf(isGitFailure, () => Effect.succeed(true)),
      ),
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
    yield* git.run(
      repository,
      ["add", "-A", "--ignore-errors", "--", ".", ...excluding([...nested, ...empty])],
      {
        env,
        successfulExitCodes: [0, 1],
      },
    );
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
    const opened = yield* openRepository(repository);
    const { commonDir, head } = opened;
    const [moves, key, nested, previous] = yield* Effect.all(
      [
        head === undefined ? Effect.succeed([]) : readHeadMoves(git, repository, head),
        keptIndexes.locate(repository, commonDir, ref),
        nestedRepositoriesOf(repository, repositories),
        previousRef === undefined ? Effect.succeedNone : readPreviousCheckpoint(git, repository, previousRef),
      ],
      { concurrency: "unbounded" },
    );
    const store = yield* openPrivateStore(commonDir);
    const { env, indexFile } = store;

    const keptTree = yield* fillIndex(key, opened, nested, store);
    yield* git
      .run(repository, ["add", "-A", "--", ".", ...excluding(nested)], { env })
      .pipe(Effect.catchIf(isGitFailure, () => recoverAdd(repository, nested, env, keptTree)));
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
    const message = `cogwork checkpoint ${ref}${headMark(moves)}`;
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

  const captureRepository = Effect.fn("CheckpointCapture.captureRepository")(
    function* (repository: string, input: CaptureFolderInput, slots: Semaphore.Semaphore) {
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
    },
    (effect, repository, { ref }) =>
      effect.pipe(
        Effect.scoped,
        Effect.annotateLogs({ repository, ref }),
        Effect.annotateSpans({ repository, ref }),
      ),
  );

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
