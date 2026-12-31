import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { readPreviousCheckpoint } from "./checkpoint-branch-switch";
import {
  capture,
  checkpointFixture,
  checkpointLayer,
  filesOf,
  first,
  gitOutput,
  otherThread,
  parentsOf,
  second,
} from "./checkpoint-fixtures";
import { CheckpointError } from "./checkpoint-git";
import { executeFixtureCommand, shell } from "./platform-fixtures";

describe.concurrent("the start commit of a checkpoint", { timeout: 60_000 }, () => {
  it.effect("has a start commit as its second parent after a branch switch", () =>
    Effect.gen(function* () {
      const { repository, run } = yield* checkpointFixture();
      const pinnedSubmodule = yield* gitOutput(repository, "rev-parse", "HEAD");
      const moveSubmodule = "git update-index --add --cacheinfo 160000,$(git rev-parse HEAD),module";
      yield* run("echo one > third.txt && echo one > fourth.txt && echo gone > removed.txt && mkdir module");
      yield* run(`${moveSubmodule} && git add -A && git commit -qm files && git checkout -q -b other`);
      yield* run("echo other > third.txt && git rm -q removed.txt && mkdir folder && echo x > folder/x.txt");
      yield* run(`${moveSubmodule} && git add -A && git commit -qm other && git checkout -q main`);
      yield* run("echo changed > tracked.txt && echo new > untracked.txt");

      yield* capture(repository, first);
      yield* run(
        `GIT_COMMITTER_DATE='@1700000000 +0000' git commit-tree ${first}^{tree} -p ${first}^ -m "$(git log -1 --format=%B ${first})" > ../older && git update-ref ${first} $(cat ../older)`,
      );
      const before = yield* gitOutput(repository, "rev-parse", first);
      yield* run("git checkout -q other && echo turn > fourth.txt");
      const after = yield* capture(repository, second, first);

      const head = yield* gitOutput(repository, "rev-parse", "HEAD");
      const [firstParent, start = ""] = yield* parentsOf(repository, after);
      const contentOf = (file: string) => gitOutput(repository, "show", `${start}:${file}`);
      assert.strictEqual(firstParent, head);
      assert.deepStrictEqual(yield* parentsOf(repository, start), [head, before]);
      assert.deepStrictEqual(yield* filesOf(repository, start), [
        ".gitignore",
        "folder/x.txt",
        "fourth.txt",
        "module",
        "third.txt",
        "tracked.txt",
        "untracked.txt",
      ]);
      assert.deepStrictEqual(
        yield* Effect.forEach(["tracked.txt", "untracked.txt", "third.txt", "fourth.txt"], contentOf, {
          concurrency: 1,
        }),
        ["changed", "new", "other", "one"],
      );
      assert.strictEqual(
        yield* gitOutput(repository, "log", "--no-walk", "--format=%ct", start),
        "1700000000",
      );
      assert.strictEqual(yield* gitOutput(repository, "rev-parse", `${start}:module`), pinnedSubmodule);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  const movesWithNoSwitch = [
    { name: "a commit", script: "echo two > tracked.txt && git commit -qam two", previousRef: first },
    { name: "a reset", script: "git reset -q --hard HEAD~1", previousRef: first },
    { name: "a pull", script: "git pull -q --ff-only ../upstream main", previousRef: first },
    {
      name: "a switch with no checkpoint before it",
      script: "git checkout -q other",
      previousRef: otherThread,
    },
    {
      name: "a switch whose later commit is not in the reflog",
      script:
        "git checkout -q other && git commit -q --allow-empty -m later && sed '$d' .git/logs/HEAD > ../log && cp ../log .git/logs/HEAD",
      previousRef: first,
    },
  ] as const;

  it.effect.each(movesWithNoSwitch)("has only the parent HEAD after $name", ({ script, previousRef }) =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      yield* run("git branch other && echo one > one.txt && git add -A && git commit -qm one");
      yield* executeFixtureCommand(root, "git clone -q repository upstream");
      yield* shell(root, `${root}/upstream`, "echo up > up.txt && git add -A && git commit -qm up");

      yield* capture(repository, first);
      const headBefore = yield* gitOutput(repository, "rev-parse", "HEAD");
      yield* run(script);
      const after = yield* capture(repository, second, previousRef);

      const head = yield* gitOutput(repository, "rev-parse", "HEAD");
      assert.notStrictEqual(head, headBefore);
      assert.deepStrictEqual(yield* parentsOf(repository, after), [head]);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("does not take a timeout for a previous checkpoint that is not there", () =>
    Effect.gen(function* () {
      const timeout = new CheckpointError({ reason: "timeout", message: "git log timed out" });

      const failure = yield* Effect.flip(
        readPreviousCheckpoint({ run: () => timeout }, "/repository", first),
      );

      assert.strictEqual(failure, timeout);
    }),
  );
});
