import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it, vi } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";

import { readCommitsHeldBy } from "./checkout.ts";
import { runCommandWith } from "./subprocess.ts";

// The Git config of a person can name a `trace2` target. Its daemon then writes into `.git`
// while the scope removes the folder.
vi.stubEnv("GIT_CONFIG_GLOBAL", "/dev/null");

const isolatedGit = [
  "-c",
  "user.name=Test",
  "-c",
  "user.email=test@example.com",
  "-c",
  "commit.gpgsign=false",
  "-c",
  "core.hooksPath=/dev/null",
];

const makeHistory = Effect.fn("makeHistory")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const root = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-decisions-git-" });
  const run = runCommandWith(yield* ChildProcessSpawner.ChildProcessSpawner);
  const git = (...args: ReadonlyArray<string>) =>
    Effect.map(run(`git ${args.join(" ")}`, "git", [...isolatedGit, ...args], root), (out) => out.trim());
  yield* git("init", "--quiet");
  yield* git("commit", "--allow-empty", "--quiet", "-m", "the merge of a feature");
  const merge = yield* git("rev-parse", "HEAD");
  yield* git("commit", "--allow-empty", "--quiet", "-m", "the commit of a live run");
  const liveRun = yield* git("rev-parse", "HEAD");
  return { root, merge, liveRun };
});

describe("the commits that the commit of a live run holds", () => {
  it.effect("hold each earlier commit of its history, and no later commit [LJ-16]", () =>
    Effect.gen(function* () {
      const { root, merge, liveRun } = yield* makeHistory();

      const held = yield* readCommitsHeldBy(root, [
        { journey: "JO-01", commit: liveRun },
        { journey: "JO-02", commit: merge },
      ]);

      assert.isTrue(held.get(liveRun)?.has(merge));
      assert.isFalse(held.get(merge)?.has(liveRun));
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );

  it.effect("fail with the journey named when Git does not know the commit [LJ-16]", () =>
    Effect.gen(function* () {
      const { root } = yield* makeHistory();

      const error = yield* Effect.flip(
        readCommitsHeldBy(root, [{ journey: "JO-01", commit: "0".repeat(40) }]),
      );

      assert.strictEqual(error._tag, "DecisionsError");
      assert.include(error.message, "JO-01");
    }).pipe(Effect.scoped, Effect.provide(NodeServices.layer)),
  );
});
