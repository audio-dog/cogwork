import { afterEach, assert, describe, it, vi } from "@effect/vitest";
import { Effect } from "effect";

import { acquireFolder } from "./live-folder.ts";
import { commitFiles, filesIn, readJson, writeFiles } from "./live-probe.mjs";
import { hasUncommittedChanges, writeResultEntry } from "./live-result.mjs";
import type { ResultEntry } from "./live-run.ts";

const entryOf = (harness: ResultEntry["harness"], passed: boolean): ResultEntry => ({
  kind: "live-run",
  journey: "JO-01",
  harness,
  passed,
  commit: "head000000000",
  date: "2026-12-18T00:00:00.000Z",
  cliVersion: "1.0.0",
});

afterEach(() => vi.unstubAllEnvs());

describe("the results of the decisions", () => {
  it.live("get one file for a journey, with one entry for each Harness in its place [LJ-11]", () =>
    Effect.gen(function* () {
      const results = `${yield* acquireFolder()}/results`;
      const write = (entry: ResultEntry) => Effect.promise(() => writeResultEntry(results, entry));
      const readEntries = () => Effect.promise(() => readJson(`${results}/JO-01.json`));

      assert.strictEqual(yield* write(entryOf("codex", true)), `${results}/JO-01.json`);
      assert.deepStrictEqual(yield* readEntries(), [entryOf("codex", true)]);

      yield* write(entryOf("cursor", true));
      yield* write(entryOf("codex", false));

      assert.deepStrictEqual(yield* readEntries(), [entryOf("codex", false), entryOf("cursor", true)]);
      assert.deepStrictEqual(yield* Effect.promise(() => filesIn(results)), ["JO-01.json"]);
    }),
  );

  it.live("are not a change of the checkout, and each other file is [LJ-14]", () =>
    Effect.gen(function* () {
      vi.stubEnv("GIT_CONFIG_GLOBAL", "/dev/null");
      const repository = yield* acquireFolder();
      const result = "docs/decisions/results/JO-01.json";
      yield* Effect.promise(() => commitFiles(repository, { "app.mjs": "", [result]: "[]" }));

      yield* Effect.promise(() =>
        writeFiles(repository, { [result]: "[{}]", "docs/decisions/results/JO-02.json": "[]" }),
      );
      assert.isFalse(hasUncommittedChanges(repository));

      yield* Effect.promise(() => writeFiles(repository, { "app.mjs": "changed" }));
      assert.isTrue(hasUncommittedChanges(repository));
    }),
  );
});
