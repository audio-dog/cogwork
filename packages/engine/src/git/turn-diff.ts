import * as Arr from "effect/Array";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Order from "effect/Order";

import type { CheckpointRef } from "./checkpoint-capture";
import {
  CheckpointError,
  CheckpointGit,
  type GitOptions,
  isGitFailure,
  layer as checkpointGitLayer,
  nulSeparated,
} from "./checkpoint-git";
import { foldersAbove } from "./checkpoint-index";

const patchBytesMaximum = 10_000_000;
const listBytesMaximum = 50_000_000;
const filesOfOneGitCall = 200;

const numstatEntry = /(\d+|-)\t(\d+|-)\t(?:\0([^\0]+)\0)?([^\0]+)\0/g;

const subjectOfMoveToExistingCommit =
  /^(?:$|(?:checkout|reset|branch|clone|fetch)\b|[^:]*\((?:start|finish|abort|reset)\): |(?:merge|pull|rebase|cherry-pick)\b[^()]*: fast-forward(?: \(no commit created; -m option ignored\))?$)/i;

export interface TurnDiffInput {
  readonly repository: string;
  readonly from: CheckpointRef;
  readonly to: CheckpointRef;
  readonly ignoreWhitespace?: boolean;
}

export interface TurnDiffFile {
  readonly path: string;
  readonly previousPath: string | null;
  readonly additions: number;
  readonly deletions: number;
}

export interface TurnDiffText {
  readonly text: string;
  readonly complete: boolean;
}

export interface TurnDiffService {
  readonly turnDiffFiles: (
    input: TurnDiffInput,
  ) => Effect.Effect<ReadonlyArray<TurnDiffFile>, CheckpointError>;
  readonly turnDiffText: (input: TurnDiffInput) => Effect.Effect<TurnDiffText, CheckpointError>;
}

interface CheckpointCommit {
  readonly commit: string;
  readonly committedAt: string;
  readonly parents: ReadonlyArray<string>;
}

interface Comparison {
  readonly repository: string;
  readonly start: { readonly commit: string };
  readonly end: { readonly commit: string };
  readonly whitespaceArguments: ReadonlyArray<string>;
}

interface Turn extends Comparison {
  readonly start: CheckpointCommit;
  readonly end: CheckpointCommit;
}

interface MovedTurn extends Turn {
  readonly startHead: string;
  readonly endHead: string;
}

interface PatchSoFar extends TurnDiffText {
  readonly bytesLeft: number;
}

type ParentsByCommit = ReadonlyMap<string, ReadonlyArray<string>>;

const lines = (stdout: string) => stdout.split("\n").filter(Boolean);

const stdinLines = (entries: Iterable<string>) => [...entries].map((entry) => `${entry}\n`).join("");

const lineCount = (count: string | undefined) => (count === "-" ? 0 : Number(count));

const parseNumstat = (stdout: string) =>
  [...stdout.matchAll(numstatEntry)].map(
    ([, additions, deletions, previousPath = null, path = ""]): TurnDiffFile => ({
      path,
      previousPath,
      additions: lineCount(additions),
      deletions: lineCount(deletions),
    }),
  );

const parseCommitWithParents = (line: string) => {
  const [commit = "", ...parents] = line.split(" ");
  return [commit, parents] as const;
};

const parseReflogEntry = (line: string) => {
  const commitEnd = line.indexOf(" ");
  return { commit: line.slice(0, commitEnd), subject: line.slice(commitEnd + 1) };
};

const movedTurn = (turn: Turn): MovedTurn | null => {
  const [startHead] = turn.start.parents;
  const [endHead] = turn.end.parents;
  const headStayed = startHead === undefined || endHead === undefined || startHead === endHead;
  return headStayed ? null : { ...turn, startHead, endHead };
};

const pathsOf = ({ path, previousPath }: TurnDiffFile) =>
  previousPath === null ? [path] : [previousPath, path];

// A pathspec of a file also matches a folder that has the name of the file at the other checkpoint.
const pathspecsOf = (batch: ReadonlyArray<TurnDiffFile>, files: ReadonlyArray<TurnDiffFile>) => {
  const paths = new Set(batch.flatMap(pathsOf));
  const othersBelow = files
    .flatMap(pathsOf)
    .filter((path) => !paths.has(path) && foldersAbove(path).some((folder) => paths.has(folder)));
  return [
    ...[...paths].map((path) => `:(literal)${path}`),
    ...othersBelow.map((path) => `:(exclude,literal)${path}`),
  ];
};

const annotated = <A, E, R>(effect: Effect.Effect<A, E, R>, { repository, from, to }: TurnDiffInput) =>
  effect.pipe(Effect.annotateLogs({ repository, from, to }), Effect.annotateSpans({ repository, from, to }));

const withoutCommits = (commits: ParentsByCommit, removed: ReadonlySet<string>): ParentsByCommit =>
  new Map([...commits].filter(([commit]) => !removed.has(commit)));

export const make = Effect.gen(function* () {
  const git = yield* CheckpointGit;

  const read = Effect.fn("TurnDiff.read")(function* (
    repository: string,
    args: ReadonlyArray<string>,
    options: GitOptions = {},
  ) {
    const { stdout, stdoutBytes } = yield* git.run(repository, args, {
      ...options,
      maxStdoutBytes: listBytesMaximum,
    });
    if (stdoutBytes <= listBytesMaximum) return stdout;
    return yield* new CheckpointError({
      reason: "git-failed",
      message: `git ${args.join(" ")}: the output of ${stdoutBytes} bytes is above the limit`,
    });
  });

  const readCommit = Effect.fn("TurnDiff.readCommit")(function* (repository: string, revision: string) {
    const header = yield* read(repository, [
      "log",
      "--no-walk",
      "--format=%H %ct %P",
      `${revision}^{commit}`,
      "--",
    ]);
    const [commit = "", committedAt = "", ...parents] = header.trim().split(" ");
    return { commit, committedAt, parents } satisfies CheckpointCommit;
  });

  const openTurn = Effect.fn("TurnDiff.openTurn")(function* ({
    repository,
    from,
    to,
    ignoreWhitespace = false,
  }: TurnDiffInput) {
    const [first, end] = yield* Effect.all([readCommit(repository, from), readCommit(repository, to)], {
      concurrency: "unbounded",
    });
    const [, secondParent] = end.parents;
    const startCommit = secondParent === undefined ? undefined : yield* readCommit(repository, secondParent);
    return {
      repository,
      start: startCommit?.parents[1] === first.commit ? startCommit : first,
      end,
      whitespaceArguments: ignoreWhitespace ? ["--ignore-all-space"] : [],
    } satisfies Turn;
  });

  const diffArguments = (
    { start, end, whitespaceArguments }: Comparison,
    formatArguments: ReadonlyArray<string>,
    pathspecs: ReadonlyArray<string>,
  ) => [
    "-c",
    "diff.suppressBlankEmpty=false",
    "diff",
    ...formatArguments,
    "--find-renames",
    "--no-color",
    "--no-ext-diff",
    "--no-textconv",
    "--submodule=short",
    "--ignore-submodules=none",
    "--src-prefix=a/",
    "--dst-prefix=b/",
    "-O/dev/null",
    ...whitespaceArguments,
    start.commit,
    end.commit,
    "--",
    ...pathspecs,
  ];

  const numstat = (
    comparison: Comparison,
    pathspecs: ReadonlyArray<string>,
    filterArguments: ReadonlyArray<string> = [],
  ) =>
    read(
      comparison.repository,
      diffArguments(comparison, ["--numstat", "-z", ...filterArguments], pathspecs),
    ).pipe(Effect.map(parseNumstat));

  // The patch of a file that became a link has a delete and an add, but --numstat compares the two.
  const filesWithPatchCounts = Effect.fn("TurnDiff.filesWithPatchCounts")(function* (
    turn: Turn,
    pathspecs: ReadonlyArray<string>,
  ) {
    const [files, typeChanges] = yield* Effect.all(
      [numstat(turn, pathspecs), numstat(turn, pathspecs, ["--diff-filter=T"])],
      { concurrency: "unbounded" },
    );
    if (typeChanges.length === 0) return files;
    const emptyTree = yield* read(turn.repository, ["hash-object", "-t", "tree", "--stdin"], { stdin: "" });
    const empty = { commit: emptyTree.trim() };
    const changedPathspecs = pathspecsOf(typeChanges, []);
    const [deleted, added] = yield* Effect.all(
      [
        numstat({ ...turn, end: empty }, changedPathspecs),
        numstat({ ...turn, start: empty }, changedPathspecs),
      ],
      { concurrency: "unbounded" },
    );
    const deletions = new Map(deleted.map((file) => [file.path, file.deletions]));
    const additions = new Map(added.map((file) => [file.path, file.additions]));
    return files.map((file) => ({
      ...file,
      additions: additions.get(file.path) ?? file.additions,
      deletions: deletions.get(file.path) ?? file.deletions,
    }));
  });

  const pathsBetween = (repository: string, from: string, to: string) =>
    read(repository, ["diff-tree", "-r", "--name-only", "-z", "--ignore-submodules=none", from, to]).pipe(
      Effect.map(nulSeparated),
    );

  // A new merge runs the merge drivers of the person, which can be any program.
  const textMergeEnvironment = Effect.fn("TurnDiff.textMergeEnvironment")(function* (repository: string) {
    const drivers = nulSeparated(
      yield* read(repository, ["config", "--null", "--name-only", "--get-regexp", "^merge\\..*\\.driver$"], {
        successfulExitCodes: [0, 1],
      }),
    );
    return Object.fromEntries([
      ["GIT_CONFIG_COUNT", String(drivers.length)],
      ...drivers.flatMap((driver, index) => [
        [`GIT_CONFIG_KEY_${index}`, driver],
        [`GIT_CONFIG_VALUE_${index}`, "git merge-file --quiet %A %O %B"],
      ]),
    ]);
  });

  // A merge commit gives only the files that differ from a new merge of its parents.
  const pathsOfCommits = Effect.fn("TurnDiff.pathsOfCommits")(function* (
    repository: string,
    revisions: ReadonlyArray<string>,
    stdin = "",
  ) {
    const env = yield* textMergeEnvironment(repository);
    const paths = yield* read(
      repository,
      [
        "log",
        "--format=",
        "--name-only",
        "-z",
        "--no-renames",
        "--ignore-submodules=none",
        "--diff-merges=remerge",
        ...revisions,
      ],
      { stdin, env },
    );
    return nulSeparated(paths);
  });

  const refsWithACommitOf = Effect.fn("TurnDiff.refsWithACommitOf")(function* (
    repository: string,
    commits: ParentsByCommit,
    namespace: "refs/remotes" | "refs/heads",
  ) {
    // A ref that has a commit also has its ancestors, so the oldest commits find each ref.
    const oldest = [...commits].flatMap(([commit, parents]) =>
      parents.some((parent) => commits.has(parent)) ? [] : ["--contains", commit],
    );
    const refs = yield* read(repository, ["for-each-ref", "--format=%(refname)", ...oldest, namespace]);
    return lines(refs);
  });

  const readReflogs = (
    { repository, start }: Turn,
    revisions: ReadonlyArray<string>,
    refs: ReadonlyArray<string> = [],
  ) =>
    read(
      repository,
      [
        "log",
        "--walk-reflogs",
        ...revisions,
        `--max-age=${start.committedAt}`,
        "--format=%H %gs",
        "--ignore-missing",
        "--stdin",
      ],
      { stdin: stdinLines(refs) },
    ).pipe(Effect.map((entries) => lines(entries).map(parseReflogEntry)));

  const commitsMadeHere = (...reflogs: Parameters<typeof readReflogs>) =>
    readReflogs(...reflogs).pipe(
      Effect.map(
        (entries) =>
          new Set(
            entries
              .filter(({ subject }) => !subjectOfMoveToExistingCommit.test(subject))
              .map(({ commit }) => commit),
          ),
      ),
    );

  const fetchedCommits = Effect.fn("TurnDiff.fetchedCommits")(function* (
    turn: MovedTurn,
    commits: ParentsByCommit,
  ) {
    const { repository, start, startHead } = turn;
    // Git reads HEAD when it gets no ref, so each empty list ends the search.
    const remoteRefs = yield* refsWithACommitOf(repository, commits, "refs/remotes");
    if (remoteRefs.length === 0) return new Set<string>();
    const fetchedTips = (yield* readReflogs(turn, [], remoteRefs))
      .filter(({ subject }) => subject !== "update by push")
      .map(({ commit }) => commit);
    if (fetchedTips.length === 0) return new Set<string>();
    const fetched = yield* read(repository, ["rev-list", `--max-age=${start.committedAt}`, "--stdin"], {
      stdin: stdinLines([...fetchedTips, `^${startHead}`]),
    });
    return new Set(lines(fetched).filter((commit) => commits.has(commit)));
  });

  const importedCommits = Effect.fn("TurnDiff.importedCommits")(
    function* (turn: MovedTurn, commits: ParentsByCommit) {
      const madeAtAHead = yield* commitsMadeHere(turn, ["--exclude=refs/*", "--all"]);
      const unproven = withoutCommits(commits, madeAtAHead);
      if (unproven.size === 0) return new Set<string>();
      const fetched = yield* fetchedCommits(turn, unproven);
      if (fetched.size === 0) return fetched;
      // The HEAD reflog of a removed worktree is gone, and the reflog of its branch stays.
      const branches = yield* refsWithACommitOf(
        turn.repository,
        new Map([...unproven].filter(([commit]) => fetched.has(commit))),
        "refs/heads",
      );
      if (branches.length === 0) return fetched;
      return fetched.difference(yield* commitsMadeHere(turn, [], branches));
    },
    Effect.catchIf(isGitFailure, () => Effect.succeed(new Set<string>())),
  );

  const pathsOfNewCommits = Effect.fn("TurnDiff.pathsOfNewCommits")(function* (turn: MovedTurn) {
    const { repository, start, startHead, endHead } = turn;
    const newCommits = yield* read(repository, [
      "rev-list",
      "--parents",
      `--max-age=${start.committedAt}`,
      `${startHead}..${endHead}`,
    ]);
    const commits = new Map(lines(newCommits).map(parseCommitWithParents));
    if (commits.size === 0) return [];
    const ownCommits = withoutCommits(commits, yield* importedCommits(turn, commits));
    if (ownCommits.size === 0) return [];
    return yield* pathsOfCommits(
      repository,
      ["--no-walk=unsorted", "--stdin"],
      stdinLines(ownCommits.keys()),
    );
  });

  const pathsOfTheTurn = Effect.fn("TurnDiff.pathsOfTheTurn")(
    function* (turn: MovedTurn) {
      const { repository, start, end, startHead, endHead } = turn;
      const paths = yield* Effect.all(
        [
          pathsBetween(repository, startHead, start.commit),
          pathsBetween(repository, endHead, end.commit),
          pathsOfCommits(repository, [`${endHead}..${startHead}`]),
          pathsOfNewCommits(turn),
        ],
        { concurrency: "unbounded" },
      );
      return new Set(paths.flat());
    },
    Effect.tapError(({ reason, message }) =>
      Effect.logWarning("could not find the files that a pull brought, so the turn diff has them", {
        reason,
        message,
      }),
    ),
    Effect.option,
  );

  // The list and the text take the same pathspecs, so Git finds the same renames for the two.
  const pathspecBatches = Effect.fn("TurnDiff.pathspecBatches")(function* (turn: Turn) {
    const everyFile: ReadonlyArray<ReadonlyArray<string>> = [[]];
    const moved = movedTurn(turn);
    if (moved === null) return everyFile;
    const [files, turnPaths] = yield* Effect.all([numstat(turn, []), pathsOfTheTurn(moved)], {
      concurrency: "unbounded",
    });
    if (Option.isNone(turnPaths)) return everyFile;
    const kept = files.filter((file) => pathsOf(file).some((path) => turnPaths.value.has(path)));
    if (kept.length === files.length) return everyFile;
    return Arr.chunksOf(kept, filesOfOneGitCall).map((batch) => pathspecsOf(batch, files));
  });

  const turnDiffFiles = Effect.fn("TurnDiff.turnDiffFiles")(function* (input: TurnDiffInput) {
    const turn = yield* openTurn(input);
    const batches = yield* pathspecBatches(turn);
    const files = yield* Effect.forEach(batches, (pathspecs) => filesWithPatchCounts(turn, pathspecs), {
      concurrency: 1,
    });
    return Arr.sortWith(files.flat(), ({ path }) => path, Order.String);
  }, annotated);

  const addPatch = Effect.fn("TurnDiff.addPatch")(function* (
    turn: Turn,
    patch: PatchSoFar,
    pathspecs: ReadonlyArray<string>,
  ) {
    if (!patch.complete) return patch;
    const { stdout, stdoutBytes } = yield* git.run(
      turn.repository,
      diffArguments(turn, ["--patch"], pathspecs),
      { maxStdoutBytes: patch.bytesLeft },
    );
    const complete = stdoutBytes <= patch.bytesLeft;
    const added = complete ? stdout : stdout.slice(0, stdout.lastIndexOf("\n") + 1);
    return { text: patch.text + added, bytesLeft: patch.bytesLeft - stdoutBytes, complete };
  });

  const turnDiffText = Effect.fn("TurnDiff.turnDiffText")(function* (input: TurnDiffInput) {
    const turn = yield* openTurn(input);
    const batches = yield* pathspecBatches(turn);
    const { text, complete } = yield* Effect.reduce(
      batches,
      (): PatchSoFar => ({ text: "", bytesLeft: patchBytesMaximum, complete: true }),
      (patch, pathspecs) => addPatch(turn, patch, pathspecs),
    );
    return { text, complete } satisfies TurnDiffText;
  }, annotated);

  return { turnDiffFiles, turnDiffText } satisfies TurnDiffService;
});

export class TurnDiff extends Context.Service<TurnDiff, TurnDiffService>()(
  "@cogwork/engine/git/turn-diff/TurnDiff",
) {}

export const layer = Layer.effect(TurnDiff, make).pipe(Layer.provide(checkpointGitLayer));
