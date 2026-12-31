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
  filesOf,
  first,
  gitOutput,
  otherThread,
  parentsOf,
  refsOf,
  second,
} from "./checkpoint-fixtures";
import { executeFixtureCommand, shell } from "./platform-fixtures";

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

  it.effect("captures the outer Repository when a Repository of the list is inside a submodule", () =>
    Effect.gen(function* () {
      const { root, repository, run } = yield* checkpointFixture();
      const checkpoints = yield* CheckpointCapture;
      yield* executeFixtureCommand(root, "git clone -q repository source");
      yield* run(
        "git -c protocol.file.allow=always submodule --quiet add ../source module && git commit -qm module",
      );
      const deep = `${repository}/module/deep`;
      yield* executeFixtureCommand(repository, "git init -q module/deep");

      const entries = yield* checkpoints.captureFolder({ repositories: [repository, deep], ref: first });

      assert.deepStrictEqual(entries.map(failureReason), ["no failure", "no failure"]);
      assert.include(yield* filesOf(repository, first), "module");
    }).pipe(Effect.provide(checkpointLayer)),
  );

  it.effect("runs git add again when a file goes away during it", () =>
    Effect.gen(function* () {
      const { repository, run } = yield* checkpointFixture();
      const commands = yield* CaptureCommands;
      yield* run("echo 'gone.txt filter=gone' > .gitattributes && echo new > gone.txt");
      yield* run("git config filter.gone.required true");
      yield* run(
        `git config filter.gone.clean 'if [ -e ../tried ]; then cat; else touch ../tried; echo "fatal: unable to stat gone.txt: No such file or directory" >&2; exit 1; fi'`,
      );

      const commit = yield* TestClock.withLive(capture(repository, first));

      assert.include(yield* filesOf(repository, commit), "gone.txt");
      assert.deepStrictEqual(
        (yield* SubscriptionRef.get(commands)).filter((call) => call.includes("--ignore-errors")),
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

  const foldersWithNoCheckpoint = [
    { name: "a folder that is no Repository", folder: ".", script: "true", message: "not a git repository" },
    {
      name: "a folder below the root of a Repository",
      folder: "repository/below",
      script: "mkdir below",
      message: "is not the root of a Repository",
    },
    {
      name: "a Repository with the files of a different folder",
      folder: "repository",
      script: "mkdir ../elsewhere && git config core.worktree ../../elsewhere",
      message: "is not the root of a Repository",
    },
  ];

  it.effect.each(foldersWithNoCheckpoint)(
    "gives a git-failed failure for $name",
    ({ folder, script, message }) =>
      Effect.gen(function* () {
        const { root, repository, run } = yield* checkpointFixture();
        const path = yield* Path.Path;
        yield* run(script);

        const failure = yield* Effect.flip(capture(path.join(root, folder), first));

        assert.strictEqual(failure.reason, "git-failed");
        assert.include(failure.message, message);
        assert.strictEqual(yield* refsOf(repository), "");
      }).pipe(Effect.provide(checkpointLayer)),
  );
});
