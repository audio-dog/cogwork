import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

import { LogProbe } from "../testing/log-probe";
import type { CheckpointRef } from "./checkpoint-capture";
import { capture, checkpointFixture, checkpointLayer, first, gitOutput, second } from "./checkpoint-fixtures";
import * as CheckpointGit from "./checkpoint-git";
import { executeFixtureCommand } from "./platform-fixtures";
import * as TurnDiff from "./turn-diff";

const third = "refs/cogwork/checkpoints/thread/2";

const turnDiffLayer = TurnDiff.layer.pipe(Layer.provideMerge(checkpointLayer));

const layerWithGitThatRefuses = (argument: string) =>
  Layer.effect(TurnDiff.TurnDiff, TurnDiff.make).pipe(
    Layer.provide(
      Layer.effect(
        CheckpointGit.CheckpointGit,
        Effect.map(CheckpointGit.make, ({ run }) => ({
          run: (...call: Parameters<typeof run>) =>
            call[1].includes(argument)
              ? new CheckpointGit.CheckpointError({ reason: "git-failed", message: `refused ${argument}` })
              : run(...call),
        })),
      ),
    ),
    Layer.provideMerge(checkpointLayer),
    Layer.provideMerge(LogProbe.captureLayer),
  );

const patchBytesMaximum = 10_000_000;

const captureTurn = Effect.fn("test.captureTurn")(function* (
  { repository, run }: Effect.Success<ReturnType<typeof checkpointFixture>>,
  script: string,
) {
  yield* capture(repository, first);
  yield* run(script);
  yield* capture(repository, second, first);
});

const readTurn = Effect.fn("test.readTurn")(function* (
  repository: string,
  options: Pick<TurnDiff.TurnDiffInput, "ignoreWhitespace"> & { readonly to?: CheckpointRef } = {},
) {
  const turnDiff = yield* TurnDiff.TurnDiff;
  const input = { repository, from: first, to: second, ...options } as const;
  return {
    files: yield* turnDiff.turnDiffFiles(input),
    patch: yield* turnDiff.turnDiffText(input),
  };
});

const changedLines = (section: string) =>
  section
    .split(/^(?=@@ )/m)
    .slice(1)
    .join("")
    .split("\n");

const countsOfPatch = (text: string) =>
  text
    .split(/^(?=diff --git )/m)
    .filter(Boolean)
    .map(changedLines)
    .map((lines) => ({
      additions: lines.filter((line) => line.startsWith("+")).length,
      deletions: lines.filter((line) => line.startsWith("-")).length,
    }));

const commitAll = (message: string) => `git add -A && git commit -qm ${message}`;
const oldCommit = (message: string) =>
  `git add -A && GIT_COMMITTER_DATE='@1500000000 +0000' git commit -qm ${message}`;
const upstreamCommit = (script: string) => `(cd ../upstream && ${script} && ${commitAll("upstream")})`;

describe.concurrent("the turn diff", { timeout: 60_000 }, () => {
  it.effect("[HM-10] has the line counts of the patch text for each file", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run(
        "printf -- '-- one\\n++ two\\nthree\\n' > dashes.txt && seq 20 > long.txt && yes gone | head -n 3 > gone.txt",
      );
      yield* run(commitAll("files"));
      yield* captureTurn(
        fixture,
        "printf -- '++ two\\n++ new\\n-- new\\nthree' > dashes.txt && git mv long.txt moved.txt && echo 21 >> moved.txt && rm gone.txt && seq 5 > 'new file.txt' && : > empty.txt",
      );

      const { files, patch } = yield* readTurn(repository);

      assert.deepStrictEqual(files, [
        { path: "dashes.txt", previousPath: null, additions: 3, deletions: 2 },
        { path: "empty.txt", previousPath: null, additions: 0, deletions: 0 },
        { path: "gone.txt", previousPath: null, additions: 0, deletions: 3 },
        { path: "moved.txt", previousPath: "long.txt", additions: 1, deletions: 0 },
        { path: "new file.txt", previousPath: null, additions: 5, deletions: 0 },
      ]);
      assert.deepStrictEqual(
        countsOfPatch(patch.text),
        files.map(({ additions, deletions }) => ({ additions, deletions })),
      );
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("[HM-11] has a file that a shell command made and that Git does not track", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository } = fixture;
      yield* captureTurn(fixture, "mkdir made && echo made > made/file.txt && echo no > ignored.txt");

      const { files, patch } = yield* readTurn(repository);

      assert.strictEqual(
        yield* gitOutput(repository, "status", "--porcelain", "--untracked-files=all"),
        "?? made/file.txt",
      );
      assert.deepStrictEqual(files, [
        { path: "made/file.txt", previousPath: null, additions: 1, deletions: 0 },
      ]);
      assert.include(patch.text, "+++ b/made/file.txt\n@@ -0,0 +1 @@\n+made\n");
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("[HM-13] is empty for two checkpoints with no change between them, which have one tree", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run("echo changed > tracked.txt && echo new > untracked.txt");
      yield* captureTurn(fixture, "true");

      const turn = yield* readTurn(repository);

      assert.strictEqual(
        yield* gitOutput(repository, "rev-parse", `${first}^{tree}`),
        yield* gitOutput(repository, "rev-parse", `${second}^{tree}`),
      );
      assert.deepStrictEqual(turn, { files: [], patch: { text: "", complete: true } });
    }).pipe(Effect.provide(turnDiffLayer)),
  );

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
        const fixture = yield* checkpointFixture();
        const { root, repository, run } = fixture;
        yield* run(`seq 20 > long.txt && ${commitAll("long")}`);
        yield* executeFixtureCommand(root, "git clone -q repository upstream");
        yield* run(`git remote add origin ../upstream && git fetch -q origin && ${before ?? "true"}`);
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

  const refusals = [
    {
      name: "each changed file, with a warning, when the search for the pulled files fails",
      argument: "--diff-merges=remerge",
      paths: ["changed.txt", "old.txt", "pulled.txt"],
      warnings: [
        [
          "could not find the files that a pull brought, so the turn diff has them",
          { reason: "git-failed", message: "refused --diff-merges=remerge" },
        ],
      ],
    },
    {
      name: "the files of each new commit when Git cannot read the reflogs",
      argument: "--walk-reflogs",
      paths: ["changed.txt", "pulled.txt"],
      warnings: [],
    },
  ];

  it.effect.each(refusals)("has $name", ({ argument, paths, warnings }) =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { root, repository, run } = fixture;
      yield* executeFixtureCommand(root, "git clone -q repository upstream");
      yield* run("git remote add origin ../upstream");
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
        logs.map(({ message }) => message),
        warnings,
      );
    }).pipe(Effect.provide(layerWithGitThatRefuses(argument))),
  );

  it.effect("has one entry with the two paths for a rename, and the counts 0 and 0 for a binary file", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run(`printf 'a\\0b' > image.bin && ${commitAll("binary")}`);
      yield* captureTurn(
        fixture,
        "mkdir folder && mv tracked.txt folder/moved.txt && printf 'a\\0bc' > image.bin",
      );

      const { files, patch } = yield* readTurn(repository);

      assert.deepStrictEqual(files, [
        { path: "folder/moved.txt", previousPath: "tracked.txt", additions: 0, deletions: 0 },
        { path: "image.bin", previousPath: null, additions: 0, deletions: 0 },
      ]);
      assert.include(patch.text, "rename from tracked.txt\nrename to folder/moved.txt\n");
      assert.include(patch.text, "Binary files a/image.bin and b/image.bin differ\n");
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("stops the text at the last full line before the limit, and a pulled file does not use it", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { root, repository, run } = fixture;
      const writeLines = (file: string) => `yes 0123456789 | head -n 550000 > ${file}`;
      yield* executeFixtureCommand(root, "git clone -q repository upstream");
      yield* run("git remote add origin ../upstream");
      yield* captureTurn(
        fixture,
        `${upstreamCommit(writeLines("a-pulled.txt"))} && git pull -q --ff-only origin main && ${writeLines("b-first.txt")} && ${writeLines("z-last.txt")} && for n in $(seq 1 200); do echo $n > n$n.txt; done`,
      );

      const { files, patch } = yield* readTurn(repository);

      const bytes = new TextEncoder().encode(patch.text).length;
      assert.strictEqual(files.length, 202);
      assert.isFalse(patch.complete);
      assert.isAtMost(bytes, patchBytesMaximum);
      assert.isAbove(bytes, patchBytesMaximum - "+0123456789\n".length);
      assert.isTrue(patch.text.endsWith("\n+0123456789\n"));
      assert.notInclude(patch.text, "a-pulled.txt");
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("leaves out the changes of only whitespace with ignoreWhitespace", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run(`seq 3 > mixed.txt && ${commitAll("mixed")}`);
      yield* captureTurn(fixture, "echo '  base  ' > tracked.txt && printf ' 1\\n2\\n3\\n4\\n' > mixed.txt");

      const strict = yield* readTurn(repository);
      const relaxed = yield* readTurn(repository, { ignoreWhitespace: true });

      assert.deepStrictEqual(strict.files, [
        { path: "mixed.txt", previousPath: null, additions: 2, deletions: 1 },
        { path: "tracked.txt", previousPath: null, additions: 1, deletions: 1 },
      ]);
      assert.deepStrictEqual(relaxed.files, [
        { path: "mixed.txt", previousPath: null, additions: 1, deletions: 0 },
      ]);
      assert.deepStrictEqual(countsOfPatch(relaxed.patch.text), [{ additions: 1, deletions: 0 }]);
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("gives a git-failed failure with the text of Git for a ref that is not there", () =>
    Effect.gen(function* () {
      const { repository } = yield* checkpointFixture();
      yield* capture(repository, first);
      const turnDiff = yield* TurnDiff.TurnDiff;
      const input = { repository, from: first, to: second } as const;

      const failures = yield* Effect.all(
        [Effect.flip(turnDiff.turnDiffFiles(input)), Effect.flip(turnDiff.turnDiffText(input))],
        { concurrency: 1 },
      );

      assert.deepStrictEqual(
        failures.map(({ reason }) => reason),
        ["git-failed", "git-failed"],
      );
      assert.include(failures[0].message, `fatal: bad revision '${second}^{commit}'`);
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("is the same with the Git settings of a person, and has the commit of a submodule", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      const submodule = `${repository}/module`;
      yield* run(`echo '*.txt diff=person' > .gitattributes && (seq 20 && echo) > long.txt`);
      yield* run(`git -c protocol.file.allow=always submodule --quiet add ${repository} module`);
      yield* run(commitAll("files"));
      const before = yield* gitOutput(submodule, "rev-parse", "HEAD");
      yield* captureTurn(
        fixture,
        "git mv long.txt moved.txt && echo 21 >> moved.txt && echo turn > tracked.txt && git -C module commit -q --allow-empty -m moved",
      );
      const after = yield* gitOutput(submodule, "rev-parse", "HEAD");
      const plain = yield* readTurn(repository);

      yield* run("echo tracked.txt > ../order && git config diff.orderFile $PWD/../order");
      yield* run(
        "git config diff.renames false && git config diff.noprefix true && git config color.ui always",
      );
      yield* run(
        "git config diff.external false && git config diff.suppressBlankEmpty true && git config diff.person.textconv 'echo converted'",
      );
      yield* run("git config diff.ignoreSubmodules all && git config diff.submodule log");

      assert.deepStrictEqual(yield* readTurn(repository), plain);
      assert.deepStrictEqual(
        plain.files.map(({ path }) => path),
        ["module", "moved.txt", "tracked.txt"],
      );
      assert.include(plain.patch.text, `-Subproject commit ${before}\n+Subproject commit ${after}\n`);
    }).pipe(Effect.provide(turnDiffLayer)),
  );
});
