import assert from "node:assert/strict";
import test from "node:test";

import { trackedFiles } from "./rule-test-harness.mjs";

const deeperFolderOrIndex = /^packages\/engine\/src\/[^/]+\/(?:.+\/|index\.ts$)/;

const moduleFolderFaults = (files) => files.filter((file) => deeperFolderOrIndex.test(file));

test("[CS-10] a folder of the engine source holds no folder and no index.ts", () => {
  assert.deepEqual(moduleFolderFaults(trackedFiles("packages/engine/src")), []);
});

test("a file in a deeper folder and an index.ts of a module are faults", () => {
  const files = [
    "packages/engine/src/index.ts",
    "packages/engine/src/git/git.ts",
    "packages/engine/src/git/git.test.ts",
    "packages/engine/src/git/index.ts",
    "packages/engine/src/testing/fakes/clock.ts",
  ];

  assert.deepEqual(moduleFolderFaults(files), [
    "packages/engine/src/git/index.ts",
    "packages/engine/src/testing/fakes/clock.ts",
  ]);
});
