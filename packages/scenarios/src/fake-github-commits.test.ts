import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem } from "effect";

import {
  acquireFakeGitHub,
  acquirePeople,
  checkRejection,
  instanceAccount,
  reader,
} from "./acquire-fake-github.ts";
import { clockFileOf, writeOffset } from "./clock.mjs";
import { makeFakeGitHub } from "./fake-github.mjs";

const hour = 3_600_000;

describe("the commits of the fake GitHub", { timeout: 30_000 }, () => {
  it.live("[AS-2325] gives the tip of the branch as the head, after a verb and after a push with Git", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { folder, github, remote, git, open, read } = yield* acquirePeople(makeFakeGitHub);
      const { checkout } = github;
      const { number, headSha } = yield* open("feature/change");
      const headOf = () => Effect.map(read(`/pulls/${number}`), ({ head }) => head.sha);
      const checksOf = (sha: string) =>
        Effect.map(read(`/commits/${sha}/check-runs`), ({ check_runs }) => check_runs.length);
      github.failCheck(number, { name: "test" });
      writeOffset(clockFileOf(folder), 5 * hour);

      const { sha } = yield* Effect.promise(() => github.pushCommit(number, { by: reader.login }));
      assert.strictEqual(yield* headOf(), sha);
      assert.deepStrictEqual([yield* checksOf(headSha), yield* checksOf(sha)], [1, 0]);
      const { updated_at: updatedAt } = yield* read(`/pulls/${number}`);
      const seconds = Math.floor(Date.parse(updatedAt) / 1000);
      assert.strictEqual(
        yield* git(remote, "log", "-1", "--format=%P|%s|%an|%at|%ct", sha),
        `${headSha}|A further change|${reader.login}|${seconds}|${seconds}`,
      );
      assert.strictEqual(
        yield* git(remote, "show", `${sha}:feature/change.txt`),
        "The feature/change\nA further change",
      );
      assert.strictEqual(yield* git(checkout, "rev-parse", "feature/change"), headSha);

      const files = { "src/new.ts": "export {};\n" };
      const second = yield* Effect.promise(() => github.pushCommit(number, { message: "Add a file", files }));
      assert.strictEqual(
        yield* git(remote, "log", "-1", "--format=%P|%s|%an", "--name-only", second.sha),
        `${sha}|Add a file|${instanceAccount.login}\n\nsrc/new.ts`,
      );

      yield* git(checkout, "fetch", "origin", "feature/change:feature/change");
      yield* git(checkout, "switch", "feature/change");
      yield* fs.writeFileString(`${checkout}/pushed.txt`, "From the Project folder\n");
      yield* git(checkout, "add", "pushed.txt");
      yield* git(checkout, "commit", "-m", "Push with Git");
      yield* git(checkout, "push", "origin", "feature/change");
      const pushed = yield* git(checkout, "rev-parse", "HEAD");
      github.failCheck(number, { name: "test" });
      assert.strictEqual(yield* checksOf(pushed), 1);
      assert.strictEqual(yield* headOf(), pushed);
      const [listed] = yield* read("/pulls?state=open");
      assert.strictEqual(listed.head.sha, pushed);

      yield* git(checkout, "commit", "--allow-empty", "-m", "Push and delete, with no read between");
      yield* git(checkout, "push", "origin", "feature/change");
      yield* git(checkout, "push", "origin", "--delete", "feature/change");
      assert.strictEqual(yield* headOf(), yield* git(checkout, "rev-parse", "HEAD"));
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("writes no file outside its folders through a symbolic link of the branch or a path", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { folder, github, remote, git, ask, open } = yield* acquireFakeGitHub(makeFakeGitHub);
      const { checkout } = github;
      const { number } = yield* open("change");
      const outside = `${folder}/outside.txt`;
      yield* fs.writeFileString(outside, "Of the person\n");
      yield* git(checkout, "switch", "change");
      yield* fs.remove(`${checkout}/change.txt`);
      yield* fs.symlink(outside, `${checkout}/change.txt`);
      yield* fs.symlink(outside, `${checkout}/next.txt`);
      yield* git(checkout, "add", "--all");
      yield* git(checkout, "commit", "-m", "Add two links");
      yield* git(checkout, "push", "origin", "change");
      yield* Effect.promise(() => github.pushCommit(number));
      yield* Effect.promise(() =>
        github.openPullRequest({ title: "Above the links", branch: "next", below: number }),
      );
      const file = "../../../../outside.txt";
      yield* checkRejection(
        () => github.pushCommit(number, { files: { [file]: "Of the fake" } }),
        `The path \`${file}\` is outside the repository`,
      );
      assert.strictEqual(yield* fs.readFileString(outside), "Of the person\n");

      const { status } = yield* ask("/repos/acme/example/compare/--output=written...main");
      assert.strictEqual(status, 404);
      assert.isFalse(yield* fs.exists(`${remote}/written...main`));
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] says that a pull request with a conflict cannot merge", () =>
    Effect.gen(function* () {
      const { github, remote, git, open, read } = yield* acquireFakeGitHub(makeFakeGitHub);
      const added = yield* open("added");
      const changed = yield* open("changed");
      const files = { "README.md": "# A different title\n" };
      yield* Effect.promise(() => github.pushCommit(changed.number, { files }));
      const mergeStateOf = (number: number) =>
        Effect.map(read(`/pulls/${number}`), ({ mergeable, mergeable_state }) => [
          mergeable,
          mergeable_state,
        ]);

      for (const { number, file } of [
        { number: added.number, file: "added.txt" },
        { number: changed.number, file: "README.md" },
      ]) {
        assert.deepStrictEqual(yield* mergeStateOf(number), [true, "clean"]);
        const { sha } = yield* Effect.promise(() => github.makeConflict(number));
        assert.strictEqual(
          yield* git(remote, "log", "-1", "--format=%H", "--name-only", "main"),
          `${sha}\n\n${file}`,
        );
        assert.deepStrictEqual(yield* mergeStateOf(number), [false, "dirty"]);
        yield* checkRejection(
          () => github.mergePullRequest(number),
          `Pull request #${number} has a conflict with main`,
        );
      }

      const orphan = yield* open("orphan");
      yield* git(github.checkout, "switch", "--orphan", "alone");
      yield* git(github.checkout, "commit", "--allow-empty", "-m", "Of no history");
      yield* git(github.checkout, "push", "--force", "origin", "HEAD:orphan");
      assert.deepStrictEqual(yield* mergeStateOf(orphan.number), [false, "dirty"]);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] ends a conflict after a push that has the commits of the base", () =>
    Effect.gen(function* () {
      const { folder, github, git, read, open } = yield* acquireFakeGitHub(makeFakeGitHub);
      const { checkout } = github;
      const { number } = yield* open("change");
      yield* git(checkout, "switch", "change");

      for (const round of [1, 2]) {
        yield* Effect.promise(() => github.makeConflict(number));
        const before = yield* read(`/pulls/${number}`);
        assert.containSubset(before, { mergeable: false, mergeable_state: "dirty" });
        writeOffset(clockFileOf(folder), round * hour);
        yield* git(checkout, "fetch", "origin");
        yield* git(checkout, "merge", "-X", "ours", "origin/main");
        yield* git(checkout, "push", "origin", "change");

        const after = yield* read(`/pulls/${number}`);
        const pushed = yield* git(checkout, "rev-parse", "HEAD");
        assert.containSubset(after, { mergeable: true, mergeable_state: "clean", head: { sha: pushed } });
        assert.isAtLeast(Date.parse(after.updated_at) - Date.parse(before.updated_at), hour / 2);
        assert.strictEqual((yield* read(`/pulls/${number}`)).updated_at, after.updated_at);
      }
      yield* Effect.promise(() => github.mergePullRequest(number));
      assert.containSubset(yield* read(`/pulls/${number}`), { merged: true });
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("[AS-2325] puts a pull request above a different one in a stack", () =>
    Effect.gen(function* () {
      const { github, remote, git, open, read } = yield* acquireFakeGitHub(makeFakeGitHub);
      const openAbove = (branch: string, below: number) =>
        Effect.promise(() => github.openPullRequest({ title: `The ${branch}`, branch, below }));
      const lowest = yield* open("lowest");
      const single = yield* open("single");
      const { sha } = yield* Effect.promise(() => github.pushCommit(lowest.number));
      const middle = yield* openAbove("middle", lowest.number);
      const top = yield* openAbove("top", middle.number);
      const second = yield* openAbove("second", single.number);

      const { base } = yield* read(`/pulls/${middle.number}`);
      assert.deepStrictEqual(base, { ref: "lowest", sha });
      assert.strictEqual(yield* git(remote, "rev-parse", "middle^"), sha);
      const stacks: ReadonlyArray<{ readonly stack: unknown }> = yield* read("/pulls");
      assert.deepStrictEqual(
        stacks.map(({ stack }) => stack),
        [
          { number: 1, position: 1, size: 3 },
          { number: 2, position: 1, size: 2 },
          { number: 1, position: 2, size: 3 },
          { number: 1, position: 3, size: 3 },
          { number: 2, position: 2, size: 2 },
        ],
      );
      assert.deepStrictEqual(yield* read("/stacks/1"), {
        number: 1,
        pull_requests: [lowest, middle, top].map(({ number }) => ({ number })),
      });
      assert.deepStrictEqual(yield* read("/stacks/2"), {
        number: 2,
        pull_requests: [single, second].map(({ number }) => ({ number })),
      });
      const last = yield* open("last");
      assert.isNull((yield* read(`/pulls/${last.number}`)).stack);
      yield* checkRejection(
        () => github.openPullRequest({ title: "No", branch: "no", below: middle.number }),
        `Pull request #${middle.number} is not the top of stack 1`,
      );
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
