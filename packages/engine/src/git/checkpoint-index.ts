import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Hash from "effect/Hash";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import {
  CheckpointGit,
  type GitEnvironment,
  ignoredPaths,
  isAtOrBelow,
  storageFailure,
} from "./checkpoint-git";

const keptIndexesFolder = "cogwork-checkpoint-indexes";
const keptIndexIdleMillis = Duration.toMillis("14 days");
const keptIndexesMaximum = 32;
const keptIndexName = /^[0-9a-f]{8}-[0-9a-f]{8}$/;

const settingsThatChangeBytes =
  "^(core\\.(sparsecheckout|autocrlf|eol|filemode|symlinks|ignorecase|precomposeunicode|checkstat|trustctime|ignorestat|attributesfile|checkroundtripencoding)|filter\\..*)$";

const absentMode = "000000";
const submoduleMode = "160000";
const undecodableCharacter = "\uFFFD";

const KeptIndexMeta = Schema.fromJsonString(
  Schema.Struct({
    fingerprint: Schema.String,
    tree: Schema.String,
  }),
);
const decodeMeta = Schema.decodeEffect(KeptIndexMeta);
const encodeMeta = Schema.encodeEffect(KeptIndexMeta);

export class StaleKeptIndex extends Data.TaggedError("StaleKeptIndex") {}

export interface KeptIndexKey {
  readonly folder: string;
  readonly repository: string;
  readonly fingerprint: string;
}

interface ClaimInput {
  readonly key: KeptIndexKey;
  readonly head: string;
  readonly nestedRepositories: ReadonlyArray<string>;
  readonly indexFile: string;
  readonly env: GitEnvironment;
}

const hex = (value: string) => (Hash.string(value) >>> 0).toString(16).padStart(8, "0");

const parseTreeChange = ([record = "", entryPath = ""]: ReadonlyArray<string>) => {
  const [capturedMode = "", headMode = "", capturedObject = "", headObject = ""] = record.slice(1).split(" ");
  return { path: entryPath, capturedMode, headMode, capturedObject, headObject };
};

type TreeChange = ReturnType<typeof parseTreeChange>;

const headEntry = (change: TreeChange) =>
  change.headMode === absentMode
    ? `0 ${change.capturedObject}\t${change.path}\0`
    : `${change.headMode} ${change.headObject}\t${change.path}\0`;

export const foldersAbove = (entryPath: string) => {
  const parts = entryPath.split("/");
  return parts.slice(1).map((_, index) => parts.slice(0, index + 1).join("/"));
};

// Git rehashes a file that is not older than the index, so a changed index must be older than its source.
export const backdateIndex = (fs: FileSystem.FileSystem, indexFile: string, source: Date) => {
  const seconds = Math.floor((source.getTime() - 1) / 1000);
  return fs.utimes(indexFile, seconds, seconds);
};

export const make = Effect.gen(function* () {
  const git = yield* CheckpointGit;
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const defaultConfigHome = Config.NonEmptyString("HOME").pipe(
    Config.map((home) => path.join(home, ".config")),
  );
  const configHome = yield* Config.NonEmptyString("XDG_CONFIG_HOME").pipe(
    Config.orElse(() => defaultConfigHome),
    Effect.option,
  );

  const globalAttributesFile = Effect.fn("CheckpointIndex.globalAttributesFile")(function* (
    repository: string,
    settings: string,
  ) {
    if (!settings.includes("core.attributesfile")) {
      return Option.map(configHome, (folder) => path.join(folder, "git", "attributes"));
    }
    const { stdout } = yield* git.run(repository, ["config", "--type=path", "--get", "core.attributesFile"], {
      successfulExitCodes: [0, 1],
    });
    const configured = stdout.replace(/\n$/, "");
    return configured === "" ? Option.none() : Option.some(path.resolve(repository, configured));
  });

  const fileSignature = (file: string) =>
    fs.stat(file).pipe(
      Effect.map(({ mtime, size, ino }) =>
        [
          Option.match(mtime, { onNone: () => "", onSome: (at) => at.getTime() }),
          size,
          Option.getOrElse(ino, () => ""),
        ].join(":"),
      ),
      Effect.orElseSucceed(() => "-"),
    );

  const locate = Effect.fn("CheckpointIndex.locate")(function* (
    repository: string,
    commonDir: string,
    ref: string,
  ) {
    const { stdout: settings } = yield* git.run(
      repository,
      ["config", "--null", "--get-regexp", settingsThatChangeBytes],
      { successfulExitCodes: [0, 1] },
    );
    const globalAttributes = yield* globalAttributesFile(repository, settings);
    const attributeFiles = [
      path.join(commonDir, "info", "attributes"),
      path.join(repository, ".gitattributes"),
      ...Option.toArray(globalAttributes),
    ];
    const root = path.join(
      yield* fs.realPath(commonDir).pipe(Effect.mapError(storageFailure)),
      keptIndexesFolder,
    );
    const signatures = yield* Effect.forEach(attributeFiles, fileSignature, { concurrency: 1 });
    const scope = ref.slice(0, ref.lastIndexOf("/") + 1);
    return {
      folder: path.join(root, `${hex(scope)}-${hex(repository)}`),
      repository,
      fingerprint: [scope, repository, settings, ...signatures].join("\0"),
    } satisfies KeptIndexKey;
  });

  // A link here would let a Repository point the removal and the writes at a folder of the person.
  const requireNoLink = Effect.fn("CheckpointIndex.requireNoLink")(function* (file: string) {
    if ((yield* fs.realPath(file)) !== file) return yield* new StaleKeptIndex();
  });

  const insideNewRepository = Effect.fn("CheckpointIndex.insideNewRepository")(function* (
    repository: string,
    paths: ReadonlyArray<string>,
  ) {
    const folders = Arr.dedupe(paths.flatMap(foldersAbove));
    const repositories = new Set(
      yield* Effect.filter(folders, (folder) => fs.exists(path.join(repository, folder, ".git")), {
        concurrency: 64,
      }),
    );
    return paths.filter((entry) => foldersAbove(entry).some((folder) => repositories.has(folder)));
  });

  const requireObjects = Effect.fn("CheckpointIndex.requireObjects")(function* (
    repository: string,
    objects: ReadonlyArray<string>,
  ) {
    if (objects.length === 0) return;
    const { stdout } = yield* git.run(repository, ["cat-file", "--batch-check=%(objecttype)"], {
      stdin: objects.map((object) => `${object}\n`).join(""),
    });
    const types = stdout.trimEnd().split("\n");
    if (types.some((type) => type !== "blob")) return yield* new StaleKeptIndex();
  });

  const updateEntries = Effect.fn("CheckpointIndex.updateEntries")(function* (
    { key, indexFile, env }: ClaimInput,
    entries: ReadonlyArray<string>,
  ) {
    if (entries.length === 0) return;
    const { mtime } = yield* fs.stat(indexFile);
    if (Option.isNone(mtime)) return yield* new StaleKeptIndex();
    yield* git.run(key.repository, ["update-index", "-z", "--index-info"], { stdin: entries.join(""), env });
    yield* backdateIndex(fs, indexFile, mtime.value);
  });

  const claim = Effect.fn("CheckpointIndex.claim")(function* (input: ClaimInput) {
    const { key, head, nestedRepositories, indexFile } = input;
    const keptFile = path.join(key.folder, "index");
    const metaFile = path.join(key.folder, "meta.json");
    yield* Effect.forEach([metaFile, keptFile], requireNoLink, { discard: true, concurrency: 1 });
    const meta = yield* fs.readFileString(metaFile);
    // A capture that stops after this point must leave nothing that the next capture trusts.
    yield* fs.remove(metaFile);
    const { tree, fingerprint } = yield* decodeMeta(meta);
    yield* fs.rename(keptFile, indexFile);
    if (fingerprint !== key.fingerprint) return yield* new StaleKeptIndex();

    const { stdout } = yield* git.run(key.repository, [
      "diff-tree",
      "-r",
      "-z",
      "--raw",
      "--no-abbrev",
      "--no-renames",
      tree,
      head,
    ]);
    const changes = Arr.chunksOf(stdout.split("\0").slice(0, -1), 2).map(parseTreeChange);
    if (changes.some((change) => change.path.includes(undecodableCharacter))) {
      return yield* new StaleKeptIndex();
    }

    const isNested = (entry: string) => nestedRepositories.some((nested) => isAtOrBelow(entry, nested));
    const takesHead = (change: TreeChange) =>
      isNested(change.path) ||
      change.capturedMode === absentMode ||
      (change.capturedMode === submoduleMode && change.headMode === absentMode);
    const captured = changes.filter((change) => !takesHead(change));
    const untracked = captured
      .filter((change) => change.headMode === absentMode)
      .map((change) => change.path);
    const dropped = new Set([
      ...(yield* ignoredPaths(git, key.repository, untracked)),
      ...(yield* insideNewRepository(key.repository, untracked)),
    ]);

    // Only refs keep an object from garbage collection, and the checkpoint of an entry can be gone.
    yield* requireObjects(
      key.repository,
      captured
        .filter((change) => !dropped.has(change.path) && change.capturedMode !== submoduleMode)
        .map((change) => change.capturedObject),
    );
    yield* updateEntries(
      input,
      changes.filter((change) => takesHead(change) || dropped.has(change.path)).map(headEntry),
    );
    return tree;
  }, Effect.option);

  const attributesChanged = (repository: string, from: string, to: string, env: GitEnvironment) =>
    git
      .run(
        repository,
        ["diff-tree", "-r", "--name-only", "--no-renames", from, to, "--", ":(top,glob)**/.gitattributes"],
        { env },
      )
      .pipe(Effect.map(({ stdout }) => stdout !== ""));

  const lastUsedAt = (folder: string) =>
    fs.stat(folder).pipe(
      Effect.map(({ mtime }) => Option.match(mtime, { onNone: () => 0, onSome: (at) => at.getTime() })),
      Effect.orElseSucceed(() => 0),
    );

  const removeOldIndexes = Effect.fn("CheckpointIndex.removeOldIndexes")(function* (keptFolder: string) {
    const root = path.dirname(keptFolder);
    const now = yield* Clock.currentTimeMillis;
    const others = yield* Effect.forEach(
      (yield* fs.readDirectory(root))
        .filter((entry) => keptIndexName.test(entry))
        .map((entry) => path.join(root, entry))
        .filter((it) => it !== keptFolder),
      (folder) => lastUsedAt(folder).pipe(Effect.map((at) => ({ folder, at }))),
      { concurrency: 1 },
    );
    const old = others
      .toSorted((left, right) => right.at - left.at)
      .filter(({ at }, index) => index >= keptIndexesMaximum - 1 || now - at > keptIndexIdleMillis);
    yield* Effect.forEach(old, ({ folder }) => fs.remove(folder, { recursive: true, force: true }), {
      discard: true,
      concurrency: 1,
    });
  });

  const keep = Effect.fn("CheckpointIndex.keep")(
    function* (key: KeptIndexKey, indexFile: string, tree: string) {
      const { folder, fingerprint } = key;
      const metaFile = path.join(folder, "meta.json");
      yield* Effect.forEach(
        [path.dirname(folder), folder],
        (it) => fs.makeDirectory(it, { recursive: true }).pipe(Effect.andThen(requireNoLink(it))),
        { discard: true, concurrency: 1 },
      );
      yield* fs.remove(metaFile, { force: true });
      yield* fs.rename(indexFile, path.join(folder, "index"));
      yield* fs.writeFileString(metaFile, yield* encodeMeta({ fingerprint, tree }), { flag: "wx" });
      yield* removeOldIndexes(folder);
    },
    (effect) => Effect.ignore(effect, { log: "Warn" }),
  );

  return { locate, claim, attributesChanged, keep } as const;
});

export class CheckpointIndex extends Context.Service<CheckpointIndex, Effect.Success<typeof make>>()(
  "@cogwork/engine/git/checkpoint-index/CheckpointIndex",
) {}

export const layer = Layer.effect(CheckpointIndex, make);
