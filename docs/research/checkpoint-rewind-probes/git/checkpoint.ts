import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

import { authoredPaths } from "./checkpoint-authored-paths.ts";
import { CheckpointError, gitRunner } from "./checkpoint-git.ts";
import { parseNumstat } from "./checkpoint-numstat.ts";

export interface Checkpoint {
  readonly repository: string;
  readonly ref: string;
  readonly commit: string;
  readonly tree: string;
  readonly head: string | null;
}

export interface CaptureInput {
  readonly repository: string;
  readonly ref: string;
  /**
   * The index that the capture starts from. Git reads only a file whose size or time is
   * different from the entry of that index.
   *
   * - `kept-index`: the index of the last capture in this folder. It knows each file that the
   *   last checkpoint holds, also a file that is not tracked.
   * - `person-index`: a copy of the index of the person, set to `HEAD`.
   * - `head`: the tree of `HEAD` with no stat data, so Git reads each file.
   *
   * With no value, the capture uses the first one that is available, in this order.
   */
  readonly seed?: "kept-index" | "person-index" | "head";
}

const checkpointIdentity = {
  GIT_AUTHOR_NAME: "Cogwork",
  GIT_AUTHOR_EMAIL: "checkpoint@cogwork.invalid",
  GIT_COMMITTER_NAME: "Cogwork",
  GIT_COMMITTER_EMAIL: "checkpoint@cogwork.invalid",
};

const lines = (stdout: string) => stdout.split("\n").filter((line) => line !== "");

export const capture = Effect.fn("Checkpoint.capture")(function* (input: CaptureInput) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const git = yield* gitRunner("capture", input.repository);

  const located = yield* git({
    args: ["rev-parse", "--path-format=absolute", "--absolute-git-dir", "--git-path", "index"],
  });
  const [gitDir = "", personIndex = ""] = lines(located.stdout);
  const head = (yield* git({
    args: ["rev-parse", "--verify", "--quiet", "HEAD^{commit}"],
    successfulExitCodes: [0, 1],
  })).stdout.trim();

  const keptIndex = path.join(gitDir, "cogwork-kept-capture-index");
  const temporaryIndex = path.join(gitDir, `cogwork-checkpoint-index-${crypto.randomUUID()}`);
  const env = { ...checkpointIdentity, GIT_INDEX_FILE: temporaryIndex };
  const removeTemporaryIndex = Effect.forEach(
    [temporaryIndex, `${temporaryIndex}.lock`],
    (file) => Effect.ignore(fs.remove(file, { force: true })),
    { discard: true },
  );

  // Git trusts the stat data of an entry only when the index file is older than the file.
  // A copy has the time of now, so the capture gives it the time of its source again.
  const copyIndex = (source: string, prepare: Effect.Effect<unknown, CheckpointError>) =>
    Effect.gen(function* () {
      const { mtime } = yield* fs.stat(source);
      if (Option.isNone(mtime)) return false;
      const indexSeconds = Math.floor((mtime.value.getTime() - 1) / 1000);
      yield* fs.copyFile(source, temporaryIndex);
      yield* prepare;
      yield* fs.utimes(temporaryIndex, indexSeconds, indexSeconds);
      return true;
    }).pipe(Effect.orElseSucceed(() => false));

  const seedFromKeptIndex = copyIndex(keptIndex, Effect.void);
  const seedFromPersonIndex =
    head === ""
      ? Effect.succeed(false)
      : copyIndex(personIndex, git({ args: ["read-tree", "--reset", "HEAD"], env }));
  const seedFromHead =
    head === ""
      ? removeTemporaryIndex
      : removeTemporaryIndex.pipe(Effect.andThen(git({ args: ["read-tree", "HEAD"], env })));
  const seeds = {
    "kept-index": [seedFromKeptIndex, seedFromPersonIndex],
    "person-index": [seedFromPersonIndex],
    head: [],
  };

  const write = Effect.gen(function* () {
    const seeded = yield* Effect.findFirst(seeds[input.seed ?? "kept-index"], (seed) => seed);
    if (Option.isNone(seeded)) yield* seedFromHead;
    yield* git({ args: ["add", "-A", "--", "."], env });
    const tree = (yield* git({ args: ["write-tree"], env })).stdout.trim();
    const parent = head === "" ? [] : ["-p", head];
    const commit = (yield* git({
      args: ["commit-tree", tree, ...parent, "-m", `cogwork checkpoint ${input.ref}`],
      env,
    })).stdout.trim();
    yield* git({ args: ["update-ref", input.ref, commit] });
    // A rename keeps the time of the index file, which the next capture needs.
    yield* Effect.ignore(fs.rename(temporaryIndex, keptIndex));
    return {
      repository: input.repository,
      ref: input.ref,
      commit,
      tree,
      head: head === "" ? null : head,
    } satisfies Checkpoint;
  });

  return yield* write.pipe(Effect.ensuring(removeTemporaryIndex));
});

export interface DiffInput {
  readonly repository: string;
  readonly from: string;
  readonly to: string;
}

export const diff = Effect.fn("Checkpoint.diff")(function* (input: DiffInput) {
  const git = yield* gitRunner("diff", input.repository);
  const numstat = yield* git({
    args: [
      "diff",
      "--numstat",
      "-z",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      `${input.from}^{commit}`,
      `${input.to}^{commit}`,
    ],
  });
  const changed = parseNumstat(numstat.stdout);
  const authored = yield* authoredPaths(git, input);
  const isAuthored = (file: (typeof changed)[number]) =>
    authored === null ||
    authored.has(file.path) ||
    (file.previousPath !== undefined && authored.has(file.previousPath));
  return {
    files: changed.filter(isAuthored),
    imported: changed.filter((file) => !isAuthored(file)),
  };
});

export const diffText = Effect.fn("Checkpoint.diffText")(function* (
  input: DiffInput & { readonly paths?: ReadonlyArray<string> },
) {
  const git = yield* gitRunner("diff", input.repository);
  const pathspec =
    input.paths === undefined ? [] : ["--", ...input.paths.map((file) => `:(top,literal)${file}`)];
  const patch = yield* git({
    args: [
      "diff",
      "--patch",
      "--no-color",
      "--no-ext-diff",
      "--no-textconv",
      `${input.from}^{commit}`,
      `${input.to}^{commit}`,
      ...pathspec,
    ],
  });
  return patch.stdout;
});

export interface RestoreInput {
  readonly repository: string;
  readonly ref: string;
}

const cleanPasses = [1, 2, 3, 4];

const checkpointCommit = Effect.fnUntraced(function* (input: RestoreInput) {
  const git = yield* gitRunner("restore", input.repository);
  const found = yield* git({
    args: ["rev-parse", "--verify", "--quiet", `${input.ref}^{commit}`],
    successfulExitCodes: [0, 1],
  });
  return found.stdout.trim();
});

export const hasCheckpoint = (input: RestoreInput) =>
  checkpointCommit(input).pipe(Effect.map((commit) => commit !== ""));

export const restore = Effect.fn("Checkpoint.restore")(function* (input: RestoreInput) {
  const git = yield* gitRunner("restore", input.repository);
  const commit = yield* checkpointCommit(input);
  if (commit === "") {
    return yield* new CheckpointError({
      operation: "restore",
      reason: "missing-checkpoint",
      repository: input.repository,
      command: `git rev-parse ${input.ref}`,
      message: "the checkpoint ref does not exist",
    });
  }

  const resetIndex = git({ args: ["reset", "--quiet", "--", "."] });
  // `git restore` fails on a pathspec that matches nothing, which is the case for an empty checkpoint.
  const tracked = yield* git({ args: ["ls-files", "--cached", `--with-tree=${commit}`, "-z", "--", "."] });
  const writeFiles =
    tracked.stdout === ""
      ? Effect.void
      : git({ args: ["restore", "--source", commit, "--worktree", "--staged", "--", "."] });
  // The files of the checkpoint are in the index now, so `clean` removes only the files that the
  // checkpoint does not have. A removed `.gitignore` shows files that it hid, so `clean` runs
  // again until a pass removes nothing.
  const removeLaterFiles = Effect.reduce(
    cleanPasses,
    () => true,
    (removedSomething, _pass) =>
      removedSomething
        ? git({ args: ["clean", "-fd", "--", "."] }).pipe(
            Effect.map((cleaned) => /^Removing /m.test(cleaned.stdout)),
          )
        : Effect.succeed(false),
  );

  yield* writeFiles.pipe(
    Effect.andThen(removeLaterFiles),
    Effect.onError(() => Effect.ignore(resetIndex)),
  );
  // A checkpoint holds no index. The index goes back to `HEAD`, so a file that was not tracked is
  // not tracked again, and nothing is staged.
  yield* resetIndex;
  return { repository: input.repository, ref: input.ref, commit };
});

export const deleteRefs = Effect.fn("Checkpoint.deleteRefs")(function* (input: {
  readonly repository: string;
  readonly prefix: string;
}) {
  const git = yield* gitRunner("delete", input.repository);
  const refs = lines((yield* git({ args: ["for-each-ref", "--format=%(refname)", input.prefix] })).stdout);
  yield* Effect.forEach(refs, (ref) => git({ args: ["update-ref", "-d", ref] }), { discard: true });
  return refs;
});
