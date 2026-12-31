import { assert, describe, it } from "@effect/vitest";
import * as Arr from "effect/Array";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";

import { LogProbe } from "../testing/log-probe";
import { capture, checkpointFixture, checkpointLayer, first, second } from "./checkpoint-fixtures";
import * as CheckpointGit from "./checkpoint-git";
import * as TurnDiff from "./turn-diff";
import {
  captureTurn,
  commitAll,
  countsOfPatch,
  fixtureWithUpstream,
  oldCommit,
  readTurn,
  turnDiffLayer,
  upstreamCommit,
} from "./turn-diff-fixtures";

const third = "refs/cogwork/checkpoints/thread/2";

const layerWithAnswer = (argument: string, answer: ReturnType<CheckpointGit.CheckpointGitService["run"]>) =>
  Layer.effect(TurnDiff.TurnDiff, TurnDiff.make).pipe(
    Layer.provide(
      Layer.effect(
        CheckpointGit.CheckpointGit,
        Effect.map(CheckpointGit.make, ({ run }) => ({
          run: (...call: Parameters<typeof run>) => (call[1].includes(argument) ? answer : run(...call)),
        })),
      ),
    ),
    Layer.provideMerge(checkpointLayer),
    Layer.provideMerge(LogProbe.captureLayer),
  );

describe.concurrent("the files that a pull brought", { timeout: 60_000 }, () => {
  const movesOfHead = [
    {
      name: "a pull, then a commit and a change of the turn",
      turn: `${upstreamCommit("echo up > pulled.txt")} && git pull -q --ff-only origin main && echo turn > committed.txt && ${commitAll("turn")} && echo turn > changed.txt`,
      paths: ["changed.txt", "committed.txt"],
    },
    {
      name: "a merge with a conflict that the turn corrected",
      turn: `${upstreamCommit("echo up > pulled.txt && echo up > tracked.txt")} && echo turn > tracked.txt && ${commitAll("turn")} && ! git pull -q --no-rebase origin main 2> ../conflict && echo both > tracked.txt && ${commitAll("merge")}`,
      paths: ["tracked.txt"],
    },
    {
      name: "a merge of commits that are older than the turn",
      before: `git checkout -q -b older && echo old > old.txt && ${oldCommit("old")} && git checkout -q main && echo main > main.txt && ${oldCommit("main")}`,
      turn: "git merge -q --no-edit older",
      paths: [],
    },
    {
      name: "a rebase of a commit of the turn",
      turn: `${upstreamCommit("echo up > pulled.txt")} && echo turn > committed.txt && ${commitAll("turn")} && git pull -q --rebase origin main`,
      paths: ["committed.txt"],
    },
    {
      name: "a fast-forward merge with a message, which Git does not use",
      turn: `${upstreamCommit("echo up > pulled.txt")} && git fetch -q origin && git merge -q -m unused origin/main`,
      paths: [],
    },
    {
      name: "a branch switch with no change",
      before: `git branch other && echo main > main.txt && ${commitAll("main")}`,
      turn: "git checkout -q other",
      paths: [],
    },
    {
      name: "a branch switch, then a commit and a change of the turn",
      before: `git branch other && echo main > main.txt && ${commitAll("main")}`,
      turn: `git checkout -q other && echo turn > committed.txt && ${commitAll("turn")} && echo turn > changed.txt`,
      paths: ["changed.txt", "committed.txt"],
    },
    {
      name: "a reset that takes a commit away",
      before: `echo own > own.txt && ${commitAll("own")}`,
      turn: "git reset -q --hard HEAD~1",
      paths: ["own.txt"],
    },
    {
      name: "a commit of a removed worktree and branch, which only a push sent",
      turn: `git worktree add -q ../side -b side && (cd ../side && echo side > side.txt && ${commitAll("side")} && git push -q origin side) && git worktree remove ../side && git branch -q -D side && git merge -q --ff-only origin/side`,
      paths: ["side.txt"],
    },
    {
      name: "a commit on no branch, which a fetch also brought",
      turn: `git checkout -q --detach && echo turn > committed.txt && ${commitAll("turn")} && git push -q origin HEAD:refs/heads/sent && git -C ../upstream branch copy sent && git fetch -q origin`,
      paths: ["committed.txt"],
    },
    {
      name: "a commit of a worktree that is removed, which a fetch also brought",
      turn: `git worktree add -q ../side -b side && (cd ../side && echo side > side.txt && ${commitAll("side")} && git push -q origin side) && git worktree remove ../side && git -C ../upstream branch copy side && git fetch -q origin && git merge -q --ff-only side`,
      paths: ["side.txt"],
    },
    {
      name: "a pull that puts a folder in place of a file with a change that was not committed",
      before: "echo dirty > tracked.txt",
      turn: `git checkout -q tracked.txt && ${upstreamCommit("git rm -q tracked.txt && mkdir tracked.txt && echo up > tracked.txt/pulled.txt")} && git pull -q --ff-only origin main`,
      paths: ["tracked.txt"],
    },
    {
      name: "a pull that renames a file with a change that was not committed before the turn",
      before: "echo dirty >> long.txt",
      turn: `git checkout -q long.txt && ${upstreamCommit("git mv long.txt renamed.txt && echo up > pulled.txt")} && git pull -q --ff-only origin main`,
      paths: ["long.txt => renamed.txt"],
    },
  ];

  it.effect.each(movesOfHead)(
    "[GC-43] has only the files of the turn after $name",
    ({ before, turn, paths }) =>
      Effect.gen(function* () {
        const fixture = yield* fixtureWithUpstream(before);
        const { repository } = fixture;
        yield* captureTurn(fixture, turn);

        const { files, patch } = yield* readTurn(repository);

        assert.deepStrictEqual(
          files.map(({ path, previousPath }) =>
            previousPath === null ? path : `${previousPath} => ${path}`,
          ),
          paths,
        );
        assert.deepStrictEqual(
          countsOfPatch(patch.text),
          files.map(({ additions, deletions }) => ({ additions, deletions })),
        );
      }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("starts at an older checkpoint itself, and not at the start commit of a later one", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run(`git branch other && echo main > main.txt && ${commitAll("main")}`);
      yield* captureTurn(fixture, "echo one > one.txt");
      yield* run("git checkout -q other && echo two > two.txt");
      yield* capture(repository, third, second);

      const { files } = yield* readTurn(repository, { to: third });

      assert.deepStrictEqual(
        files.map(({ path }) => path),
        ["main.txt", "one.txt", "two.txt"],
      );
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  const warning = "could not find the files that a pull brought, so the turn diff has them";
  const everyFile = ["changed.txt", "old.txt", "pulled.txt"];
  const badAnswers = [
    {
      name: "each changed file, with a warning, when the search for the pulled files fails",
      argument: "--diff-merges=remerge",
      answer: new CheckpointGit.CheckpointError({ reason: "git-failed", message: "refused" }),
      paths: everyFile,
      warnings: [warning],
    },
    {
      name: "each changed file, with a warning, when a list of paths is above its limit",
      argument: "--diff-merges=remerge",
      answer: Effect.succeed({ stdout: "", stdoutBytes: 1_200_000_006 }),
      paths: everyFile,
      warnings: [warning],
    },
    {
      name: "each changed file, with a warning, when the read of the reflogs has a timeout",
      argument: "--walk-reflogs",
      answer: new CheckpointGit.CheckpointError({ reason: "timeout", message: "git log timed out" }),
      paths: everyFile,
      warnings: [warning],
    },
    {
      name: "the files of each new commit when Git cannot read the reflogs",
      argument: "--walk-reflogs",
      answer: new CheckpointGit.CheckpointError({ reason: "git-failed", message: "refused" }),
      paths: ["changed.txt", "pulled.txt"],
      warnings: [],
    },
  ];

  it.effect.each(badAnswers)("has $name", ({ argument, answer, paths, warnings }) =>
    Effect.gen(function* () {
      const fixture = yield* fixtureWithUpstream();
      const { repository } = fixture;
      yield* captureTurn(
        fixture,
        `(cd ../upstream && echo old > old.txt && ${oldCommit("old")}) && ${upstreamCommit("echo up > pulled.txt")} && git pull -q --ff-only origin main && echo turn > changed.txt`,
      );

      const files = yield* (yield* TurnDiff.TurnDiff).turnDiffFiles({ repository, from: first, to: second });

      assert.deepStrictEqual(
        files.map(({ path }) => path),
        paths,
      );
      const logs = yield* (yield* LogProbe).entries;
      assert.deepStrictEqual(
        logs.map(({ message }) => Arr.ensure(message)[0]),
        warnings,
      );
    }).pipe(Effect.provide(layerWithAnswer(argument, answer))),
  );

  it.effect("runs no merge driver of the person", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { root, repository, run } = fixture;
      const fs = yield* FileSystem.FileSystem;
      yield* run(`seq 20 > long.txt && ${commitAll("long")} && git checkout -q -b older`);
      yield* run(`echo 21 >> long.txt && ${oldCommit("last")} && git checkout -q main`);
      yield* run(`(echo 0 && seq 20) > long.txt && ${oldCommit("first")}`);
      yield* run("echo 'long.txt merge=person' > .git/info/attributes");
      yield* captureTurn(fixture, "git merge -q --no-edit older");
      yield* run(`git config merge.person.driver 'touch ${root}/driver-ran; false'`);

      const { files } = yield* readTurn(repository);

      assert.deepStrictEqual(files, []);
      assert.isFalse(yield* fs.exists(`${root}/driver-ran`));
    }).pipe(Effect.provide(turnDiffLayer)),
  );
});
