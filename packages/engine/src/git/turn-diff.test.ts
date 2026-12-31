import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { capture, checkpointFixture, first, gitOutput, second } from "./checkpoint-fixtures";
import * as TurnDiff from "./turn-diff";
import {
  captureTurn,
  commitAll,
  countsOfPatch,
  fixtureWithUpstream,
  readTurn,
  turnDiffLayer,
  upstreamCommit,
} from "./turn-diff-fixtures";

const patchBytesMaximum = 10_000_000;

describe.concurrent("the turn diff", { timeout: 60_000 }, () => {
  it.effect("[HM-10] has the line counts of the patch text for each file", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run(
        "printf -- '-- one\\n++ two\\nthree\\n' > dashes.txt && seq 20 > long.txt && yes gone | head -n 3 > gone.txt",
      );
      yield* run(`printf target > link && ${commitAll("files")}`);
      yield* captureTurn(
        fixture,
        "printf -- '++ two\\n++ new\\n-- new\\nthree' > dashes.txt && git mv long.txt moved.txt && echo 21 >> moved.txt && rm gone.txt && seq 5 > 'new file.txt' && : > empty.txt && rm link && ln -s target link",
      );

      const { files, patch } = yield* readTurn(repository);

      assert.deepStrictEqual(files, [
        { path: "dashes.txt", previousPath: null, additions: 3, deletions: 2 },
        { path: "empty.txt", previousPath: null, additions: 0, deletions: 0 },
        { path: "gone.txt", previousPath: null, additions: 0, deletions: 3 },
        { path: "link", previousPath: null, additions: 1, deletions: 1 },
        { path: "moved.txt", previousPath: "long.txt", additions: 1, deletions: 0 },
        { path: "new file.txt", previousPath: null, additions: 5, deletions: 0 },
      ]);
      assert.deepStrictEqual(
        countsOfPatch(patch.text),
        files.map(({ additions, deletions }) => ({ additions, deletions })),
      );
      assert.include(patch.text, "rename from long.txt\nrename to moved.txt\n");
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

  it.effect("has the counts 0 and 0 for a binary file", () =>
    Effect.gen(function* () {
      const fixture = yield* checkpointFixture();
      const { repository, run } = fixture;
      yield* run(`printf 'a\\0b' > image.bin && ${commitAll("binary")}`);
      yield* captureTurn(fixture, "printf 'a\\0bc' > image.bin");

      const { files, patch } = yield* readTurn(repository);

      assert.deepStrictEqual(files, [{ path: "image.bin", previousPath: null, additions: 0, deletions: 0 }]);
      assert.include(patch.text, "Binary files a/image.bin and b/image.bin differ\n");
    }).pipe(Effect.provide(turnDiffLayer)),
  );

  it.effect("stops the text at the last full line before the limit, and a pulled file does not use it", () =>
    Effect.gen(function* () {
      const fixture = yield* fixtureWithUpstream();
      const { repository } = fixture;
      const writeLines = (file: string) => `yes 0123456789 | head -n 550000 > ${file}`;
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
