import { assert, describe, it } from "@effect/vitest";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Result from "effect/Result";
import * as SubscriptionRef from "effect/SubscriptionRef";
import { TestClock } from "effect/testing";

import { CheckpointCapture } from "./checkpoint-capture";
import {
  awaitCommand,
  capture,
  CaptureCommands,
  checkpointFixture,
  checkpointLayer,
  failureReason,
  gitOutput,
} from "./checkpoint-fixtures";
import { executeFixtureCommand, shell } from "./platform-fixtures";

const first = "refs/cogwork/checkpoints/thread/0";
const second = "refs/cogwork/checkpoints/thread/1";
const otherThread = "refs/cogwork/checkpoints/other/0";

const filesOf = (repository: string, commit: string) =>
  gitOutput(repository, "ls-tree", "-r", "--name-only", commit).pipe(
    Effect.map((names) => names.split("\n")),
  );

const parentsOf = (repository: string, commit: string) =>
  gitOutput(repository, "log", "--no-walk", "--format=%P", commit).pipe(
    Effect.map((parents) => parents.split(" ").filter(Boolean)),
  );

const refsOf = (repository: string) => gitOutput(repository, "for-each-ref", "refs/cogwork");

const stateOfPerson = Effect.fn("test.stateOfPerson")(function* (repository: string) {
  const fs = yield* FileSystem.FileSystem;
  return {
    index: yield* fs.readFile(`${repository}/.git/index`),
    head: yield* gitOutput(repository, "rev-parse", "HEAD"),
    branch: yield* gitOutput(repository, "symbolic-ref", "HEAD"),
    branches: yield* gitOutput(repository, "for-each-ref", "refs/heads"),
    stash: yield* gitOutput(repository, "stash", "list", "--format=%H %gs"),
    status: yield* gitOutput(repository, "--no-optional-locks", "status", "--porcelain=v2", "--branch"),
    reflog: yield* gitOutput(repository, "reflog"),
  };
});

const leftoversOf = Effect.fn("test.leftoversOf")(function* (repository: string) {
  const fs = yield* FileSystem.FileSystem;
  const entries = yield* fs.readDirectory(`${repository}/.git`, { recursive: true });
  return entries.filter((entry) => /cogwork|tmp_obj/.test(entry));
});

const waitingFilter = (marker: string) =>
  `echo 'slow.txt filter=wait' > .gitattributes && echo slow > slow.txt && git config filter.wait.clean 'while [ ! -e ${marker} ]; do sleep 0.02; done; cat'`;

describe.concurrent("captureFolder", { timeout: 60_000 }, () => {
  it.effect(
    "[GC-40] holds tracked and untracked files and no ignored file, and starts again from the kept index",
    () =>
      Effect.gen(function* () {
        const { repository, run } = yield* checkpointFixture();
        const commands = yield* CaptureCommands;
        yield* run("echo changed > tracked.txt && echo new > untracked.txt && echo no > ignored.txt");
        yield* run("echo later > later-ignored.txt");

        const before = yield* capture(repository, first);
        yield* run("echo later-ignored.txt >> .gitignore && echo more > untracked.txt");
        yield* SubscriptionRef.set(commands, []);
        const after = yield* capture(repository, second);

        assert.deepStrictEqual(yield* filesOf(repository, before), [
          ".gitignore",
          "later-ignored.txt",
          "tracked.txt",
          "untracked.txt",
        ]);
        assert.strictEqual(yield* gitOutput(repository, "show", `${first}:tracked.txt`), "changed");
        assert.deepStrictEqual(yield* filesOf(repository, after), [
          ".gitignore",
          "tracked.txt",
          "untracked.txt",
        ]);
        assert.strictEqual(yield* gitOutput(repository, "show", `${second}:untracked.txt`), "more");
        const calls = yield* SubscriptionRef.get(commands);
        assert.isTrue(calls.some((call) => call.includes(" add -A ")));
        assert.deepStrictEqual(
          calls.filter((call) => call.includes("read-tree")),
          [],
        );
      }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect(
    "[HM-12] moves no HEAD and no branch, stages nothing, and keeps the index, the stash and the status",
    () =>
      Effect.gen(function* () {
        const { repository, run } = yield* checkpointFixture();
        yield* run("echo stashed > tracked.txt && git stash -q");
        yield* run("echo staged > staged.txt && git add staged.txt && echo changed > tracked.txt");
        yield* run("echo new > untracked.txt");
        const before = yield* stateOfPerson(repository);
        yield* capture(repository, first);
        yield* capture(repository, second);

        assert.deepStrictEqual(yield* stateOfPerson(repository), before);
      }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("is a commit of Cogwork, and runs no hook of the person", () =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      const fs = yield* FileSystem.FileSystem;
      yield* run(
        `for hook in post-index-change reference-transaction; do printf '#!/bin/sh\\ntouch ${root}/hook-ran\\n' > .git/hooks/$hook && chmod +x .git/hooks/$hook; done`,
      );
      yield* run("echo new > untracked.txt");

      const commit = yield* capture(repository, first);

      assert.isFalse(yield* fs.exists(`${root}/hook-ran`));
      assert.strictEqual(
        yield* gitOutput(repository, "log", "--no-walk", "--format=%an %cn", commit),
        "Cogwork Cogwork",
      );
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("ends at its limit with no ref and no index, and gives the other Repository its checkpoint", () =>
    Effect.gen(function* () {
      const slow = yield* checkpointFixture();
      const quick = yield* checkpointFixture();
      const checkpoints = yield* CheckpointCapture;
      yield* slow.run(waitingFilter(`${slow.root}/never`));

      const fiber = yield* checkpoints
        .captureFolder({
          repositories: [slow.repository, quick.repository],
          ref: first,
          limit: Duration.seconds(5),
        })
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* awaitCommand(slow.repository, " add -A ");
      yield* awaitCommand(quick.repository, " update-ref ");
      yield* TestClock.adjust("5 seconds");
      const [slowEntry, quickEntry] = yield* Fiber.join(fiber);

      assert.strictEqual(slowEntry?.repository, slow.repository);
      assert.strictEqual(failureReason(slowEntry), "timeout");
      assert.strictEqual(yield* refsOf(slow.repository), "");
      assert.deepStrictEqual(yield* leftoversOf(slow.repository), []);
      assert.strictEqual(quickEntry?.repository, quick.repository);
      assert.deepStrictEqual(
        quickEntry?.result,
        Result.succeed({ ref: first, commit: yield* gitOutput(quick.repository, "rev-parse", first) }),
      );
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("counts the wait for an earlier capture of the Repository, which then ends with its ref", () =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      const checkpoints = yield* CheckpointCapture;
      const commands = yield* CaptureCommands;
      yield* run(waitingFilter(`${root}/continue`));

      const earlier = yield* Effect.forkChild(capture(repository, first), { startImmediately: true });
      yield* awaitCommand(repository, " add -A ");
      const callsBefore = yield* SubscriptionRef.get(commands);
      const later = yield* checkpoints
        .captureFolder({ repositories: [repository], ref: otherThread, limit: Duration.seconds(5) })
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* TestClock.adjust("5 seconds");
      const [waited] = yield* Fiber.join(later);
      const callsAfter = yield* SubscriptionRef.get(commands);
      yield* executeFixtureCommand(root, "touch continue");
      const commit = yield* Fiber.join(earlier);

      assert.strictEqual(failureReason(waited), "timeout");
      assert.deepStrictEqual(callsAfter, callsBefore);
      assert.strictEqual(yield* refsOf(repository), `${commit} commit\t${first}`);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("leaves a Repository of the list out of the commit of the outer one, and keeps a submodule", () =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      const path = yield* Path.Path;
      const checkpoints = yield* CheckpointCapture;
      const commands = yield* CaptureCommands;
      const inner = path.join(repository, "inner");
      const submodule = path.join(repository, "module");
      const ignored = path.join(repository, "ignored.txt");
      yield* executeFixtureCommand(
        repository,
        "git init -q -b main inner && git init -q -b main ignored.txt",
      );
      yield* shell(root, inner, "echo inner > file.txt && git add -A && git commit -qm inner");
      yield* shell(root, ignored, "echo ignored > file.txt && git add -A && git commit -qm ignored");
      yield* run(`git -c protocol.file.allow=always submodule --quiet add ${inner} module`);
      yield* shell(root, submodule, "git commit -q --allow-empty -m moved");

      const repositories = [repository, inner, submodule, ignored];
      const entries = yield* checkpoints.captureFolder({ repositories, ref: first });
      yield* SubscriptionRef.set(commands, []);
      yield* checkpoints.captureFolder({ repositories, ref: second });

      assert.deepStrictEqual(entries.map(failureReason), [
        "no failure",
        "no failure",
        "no failure",
        "no failure",
      ]);
      assert.deepStrictEqual(yield* filesOf(repository, first), [
        ".gitignore",
        ".gitmodules",
        "module",
        "tracked.txt",
      ]);
      assert.strictEqual(
        yield* gitOutput(repository, "rev-parse", `${first}:module`),
        yield* gitOutput(submodule, "rev-parse", "HEAD"),
      );
      assert.deepStrictEqual(yield* filesOf(inner, first), ["file.txt"]);
      const calls = yield* SubscriptionRef.get(commands);
      assert.deepStrictEqual(
        calls.filter((call) => call.includes("read-tree")),
        [],
      );
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("has HEAD as its first parent, and no parent in a Repository with no commit", () =>
    Effect.gen(function* () {
      const { root, repository } = yield* checkpointFixture();
      const path = yield* Path.Path;
      const empty = path.join(root, "empty");
      yield* executeFixtureCommand(root, "git init -q -b main empty && echo new > empty/new.txt");

      const withHead = yield* capture(repository, first);
      const withNoHead = yield* capture(empty, first);

      assert.deepStrictEqual(yield* parentsOf(repository, withHead), [
        yield* gitOutput(repository, "rev-parse", "HEAD"),
      ]);
      assert.deepStrictEqual(yield* parentsOf(empty, withNoHead), []);
      assert.deepStrictEqual(yield* filesOf(empty, withNoHead), ["new.txt"]);
    }).pipe(Effect.provide(checkpointLayer)),
  );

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

  it.effect("holds an edit that an assume-unchanged entry hides from the status", () =>
    Effect.gen(function* () {
      const { repository, run } = yield* checkpointFixture();
      yield* run("git update-index --assume-unchanged tracked.txt && echo hidden > tracked.txt");

      yield* capture(repository, first);

      assert.strictEqual(yield* gitOutput(repository, "show", `${first}:tracked.txt`), "hidden");
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("leaves out a file that it cannot read and a nested Repository with no commit", () =>
    Effect.gen(function* () {
      const { repository, run } = yield* checkpointFixture();
      yield* capture(repository, first);
      yield* run("echo new > new.txt && echo secret > unreadable.txt && chmod 000 unreadable.txt");
      yield* executeFixtureCommand(repository, "git init -q nested && echo x > nested/x.txt");

      const commit = yield* capture(repository, second);

      assert.deepStrictEqual(yield* filesOf(repository, commit), [".gitignore", "new.txt", "tracked.txt"]);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  const keptIndexLimits = [
    { name: "of more than 14 days", days: [13, 15], left: ["index-13"] },
    {
      name: "above the 32 newest ones",
      days: Array.from({ length: 32 }, (_, n) => (n + 1) / 10),
      left: Array.from({ length: 31 }, (_, n) => `index-${(n + 1) / 10}`),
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
        days.map((age) => ({ kept: `${folder}/index-${age}`, usedAt: now / 1000 - age * 86_400 })),
        ({ kept, usedAt }) =>
          fs.makeDirectory(kept, { recursive: true }).pipe(Effect.andThen(fs.utimes(kept, usedAt, usedAt))),
        { discard: true, concurrency: 1 },
      );

      yield* capture(repository, first);

      const names = yield* fs.readDirectory(folder);
      assert.sameMembers(
        names.filter((name) => name.startsWith("index-")),
        left,
      );
      assert.strictEqual(names.length, left.length + 1);
    }).pipe(Effect.provide(checkpointLayer)),
  );

  const foldersWithNoCheckpoint = [
    { name: "a folder that is no Repository", folder: ".", message: "not a git repository" },
    {
      name: "a folder below the root of a Repository",
      folder: "repository/below",
      message: "is not the root of a Repository",
    },
  ];

  it.effect.each(foldersWithNoCheckpoint)("gives a git-failed failure for $name", ({ folder, message }) =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      const path = yield* Path.Path;
      yield* run("mkdir below");

      const failure = yield* Effect.flip(capture(path.join(root, folder), first));

      assert.strictEqual(failure.reason, "git-failed");
      assert.include(failure.message, message);
      assert.strictEqual(yield* refsOf(repository), "");
    }).pipe(Effect.provide(checkpointLayer)),
  );
});
