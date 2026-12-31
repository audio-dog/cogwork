import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import { TestClock } from "effect/testing";

import { capture, checkpointFixture, checkpointLayer, first, gitOutput, second } from "./checkpoint-fixtures";
import { executeFixtureCommand } from "./platform-fixtures";

const indexName = (age: number) => `0000${String(age * 10).padStart(4, "0")}-00000000`;

describe.concurrent("the kept index of a checkpoint", { timeout: 60_000 }, () => {
  const changesOfTheBytes = [
    { name: "core.autocrlf", script: "git config core.autocrlf input" },
    {
      name: "the .gitattributes file of a folder",
      script: "echo '*.txt text eol=lf' > folder/.gitattributes",
    },
    { name: "info/attributes", script: "echo '*.txt text eol=lf' > .git/info/attributes" },
  ];

  it.effect.each(changesOfTheBytes)("does not trust the kept index after a change of $name", ({ script }) =>
    Effect.gen(function* () {
      const { repository, run } = yield* checkpointFixture();
      yield* run(
        "mkdir folder && printf 'a\\r\\nb\\r\\n' > folder/lines.txt && touch -t 202001010000 folder/lines.txt",
      );
      const sizeIn = (ref: string) => gitOutput(repository, "cat-file", "-s", `${ref}:folder/lines.txt`);

      yield* capture(repository, first);
      yield* run(script);
      yield* capture(repository, second);

      assert.deepStrictEqual([yield* sizeIn(first), yield* sizeIn(second)], ["6", "4"]);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  const keptIndexLimits = [
    { name: "of more than 14 days", days: [13, 15], left: [indexName(13)] },
    {
      name: "above the 32 newest ones",
      days: Array.from({ length: 32 }, (_, n) => (n + 1) / 10),
      left: Array.from({ length: 31 }, (_, n) => indexName((n + 1) / 10)),
    },
  ];

  it.effect.each(keptIndexLimits)("removes a kept index $name", ({ days, left }) =>
    Effect.gen(function* () {
      const { repository } = yield* checkpointFixture();
      const fs = yield* FileSystem.FileSystem;
      const folder = `${repository}/.git/cogwork-checkpoint-indexes`;
      const now = Date.parse("2027-01-15T00:00:00Z");
      yield* TestClock.setTime(now);
      yield* Effect.forEach(
        [
          { kept: `${folder}/not-an-index`, usedAt: 0 },
          ...days.map((age) => ({ kept: `${folder}/${indexName(age)}`, usedAt: now / 1000 - age * 86_400 })),
        ],
        ({ kept, usedAt }) =>
          fs.makeDirectory(kept, { recursive: true }).pipe(Effect.andThen(fs.utimes(kept, usedAt, usedAt))),
        { discard: true, concurrency: 1 },
      );

      yield* capture(repository, first);

      const names = yield* fs.readDirectory(folder);
      assert.sameMembers(
        names.filter((name) => name.startsWith("0000")),
        left,
      );
      assert.include(names, "not-an-index");
      assert.strictEqual(names.length, left.length + 2);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  const linkedPaths = [
    { name: "the folder of all kept indexes", below: () => "." },
    { name: "the folder of its kept index", below: (kept: string) => kept },
    { name: "its kept index", below: (kept: string) => `${kept}/index` },
  ];

  it.effect.each(linkedPaths)("changes nothing outside the Repository when $name is a link", ({ below }) =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const folder = path.join(repository, ".git", "cogwork-checkpoint-indexes");
      yield* TestClock.setTime(Date.parse("2027-01-15T00:00:00Z"));
      yield* capture(repository, first);
      const [kept = ""] = yield* fs.readDirectory(folder);
      const linked = path.join(folder, below(kept));
      yield* run(
        "cd .git/cogwork-checkpoint-indexes && mkdir 00000001-00000000 && echo photo > 00000001-00000000/photo.txt && touch -t 202001010000 00000001-00000000",
      );
      yield* fs.rename(linked, path.join(root, "outside"));
      yield* fs.symlink(path.join(root, "outside"), linked);
      yield* executeFixtureCommand(root, "cp -Rp outside before");
      yield* run("echo new > untracked.txt");

      yield* capture(repository, second);

      assert.strictEqual(
        yield* gitOutput(root, "diff", "--no-index", "--name-status", "before", "outside"),
        "",
      );
      assert.strictEqual(yield* gitOutput(repository, "show", `${second}:untracked.txt`), "new");
    }).pipe(Effect.provide(checkpointLayer)),
  );
});
