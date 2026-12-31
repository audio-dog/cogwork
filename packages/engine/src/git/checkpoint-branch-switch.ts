import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { type CheckpointGitService, type GitEnvironment, isGitFailure } from "./checkpoint-git";

const headMovesLimit = 512;
const headMarkTrailer = "Cogwork-Head-Moved-At";
const headMarkPattern = new RegExp(`^${headMarkTrailer}: (\\d+) (\\d+)$`, "m");
const headMovePattern = /^([0-9a-f]+) HEAD@\{(\d+)\} (.*)$/;
const submoduleChange = /^:(?:160000 |[0-7]{6} 160000 )/;
const treeChange = /^:[0-7]{6} ([0-7]{6}) [0-9a-f]+ ([0-9a-f]+) [A-Z]\t/;

interface HeadMove {
  readonly to: string;
  readonly at: string;
  readonly reason: string;
}

export type HeadMovesNewestFirst = ReadonlyArray<HeadMove>;

interface PreviousCheckpoint {
  readonly commit: string;
  readonly tree: string;
  readonly committedAt: string;
  readonly head: string;
  readonly message: string;
}

interface StartCommitInput {
  readonly repository: string;
  readonly previous: PreviousCheckpoint;
  readonly moves: HeadMovesNewestFirst;
  readonly env: GitEnvironment;
}

const parseHeadMove = (line: string) => {
  const [, to, at, reason] = headMovePattern.exec(line) ?? [];
  const incomplete = to === undefined || at === undefined || reason === undefined;
  return incomplete ? [] : [{ to, at, reason } satisfies HeadMove];
};

// The newest move is not the one to `head` when `HEAD` moves during the read, or moved with no reflog entry.
export const readHeadMoves = (git: CheckpointGitService, repository: string, head: string) =>
  git
    .run(repository, [
      "log",
      "--walk-reflogs",
      "-n",
      String(headMovesLimit),
      "--date=unix",
      "--format=%H %gd %gs",
      "HEAD",
      "--",
    ])
    .pipe(
      Effect.map(({ stdout }): HeadMovesNewestFirst => stdout.split("\n").flatMap(parseHeadMove)),
      Effect.map((moves) => (moves[0]?.to === head ? moves : [])),
      Effect.catchIf(isGitFailure, () => Effect.succeed([])),
    );

// Moves share a second, so the mark also has the count of the moves in that second.
export const headMark = (moves: HeadMovesNewestFirst) => {
  const last = moves[0];
  if (last === undefined) return "";
  return `\n\n${headMarkTrailer}: ${last.at} ${moves.filter((move) => move.at === last.at).length}`;
};

export const readPreviousCheckpoint = Effect.fn("CheckpointCapture.readPreviousCheckpoint")(
  function* (git: CheckpointGitService, repository: string, ref: string) {
    const { stdout: message } = yield* git.run(repository, [
      "log",
      "--no-walk",
      "--format=%H %T %ct %P%n%B",
      `${ref}^{commit}`,
    ]);
    const [commit = "", tree = "", committedAt = "", head = ""] = (message.split("\n")[0] ?? "").split(" ");
    return Option.some<PreviousCheckpoint>({ commit, tree, committedAt, head, message });
  },
  Effect.catchIf(isGitFailure, () => Effect.succeedNone),
);

const movesAfter = (moves: HeadMovesNewestFirst, previous: PreviousCheckpoint) => {
  const [, markedAt, markedCount] = headMarkPattern.exec(previous.message) ?? [];
  const oldestMarked = moves.findLastIndex((move) => move.at === markedAt);
  const scanEndedInMarkedSecond = oldestMarked === headMovesLimit - 1;
  const marked = oldestMarked - Number(markedCount) + 1;
  if (scanEndedInMarkedSecond || moves[marked]?.to !== previous.head) return [];
  return moves.slice(0, marked + 1);
};

const switchesOldestFirst = (moves: HeadMovesNewestFirst) =>
  moves
    .map(({ to, reason }, index) => ({ from: moves[index + 1]?.to ?? to, to, reason }))
    .filter(({ from, to, reason }) => from !== to && reason.startsWith("checkout: moving from "))
    .toReversed();

const applySwitch = Effect.fn("CheckpointCapture.applySwitch")(function* (
  git: CheckpointGitService,
  repository: string,
  env: GitEnvironment,
  { from, to }: { readonly from: string; readonly to: string },
) {
  const { stdout } = yield* git.run(repository, ["diff-tree", "-r", "--no-renames", from, to]);
  const entries = stdout
    .split("\n")
    .filter((line) => line !== "" && !submoduleChange.test(line))
    .map((line) => `${line.replace(treeChange, "$1 $2\t")}\n`);
  yield* git.run(repository, ["update-index", "--index-info"], { stdin: entries.join(""), env });
});

export const writeStartCommit = Effect.fn("CheckpointCapture.writeStartCommit")(
  function* (git: CheckpointGitService, { repository, previous, moves, env }: StartCommitInput) {
    const switches = switchesOldestFirst(movesAfter(moves, previous));
    const landedOn = switches.at(-1)?.to;
    if (landedOn === undefined) return Option.none();

    yield* git.run(repository, ["read-tree", previous.tree], { env });
    yield* Effect.forEach(switches, (move) => applySwitch(git, repository, env, move), {
      discard: true,
      concurrency: 1,
    });
    const tree = (yield* git.run(repository, ["write-tree"], { env })).stdout.trim();
    if (tree === previous.tree) return Option.none();

    const { stdout } = yield* git.run(
      repository,
      ["commit-tree", tree, "-p", landedOn, "-p", previous.commit, "-m", "cogwork checkpoint: branch switch"],
      { env: { ...env, GIT_COMMITTER_DATE: `@${previous.committedAt} +0000` } },
    );
    return Option.some(stdout.trim());
  },
  Effect.tapError(({ reason, message }) =>
    Effect.logWarning("could not make the start commit of a branch switch", { reason, message }),
  ),
  Effect.orElseSucceed(() => Option.none<string>()),
);
