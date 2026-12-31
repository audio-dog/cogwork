import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const engineSource = path.join(repoRoot, "packages/engine/src");

const filesOfTheModule = {
  "[RD-1407]": "registry.ts",
  "[RD-1408]": "registry-errors.ts",
  "[RD-1409]": "registry-loading.ts",
  "[RD-1410]": "registry-lookup.ts",
  "[RD-1411]": "registry-management.ts",
  "[RD-1412]": "registry-rows.ts",
  "[RD-1413]": "registry-service.ts",
  "[RD-1414]": "projector.ts",
};

for (const [row, file] of Object.entries(filesOfTheModule)) {
  test(`${row} ${file} is in the module projects, and not in the root`, () => {
    const places = [`projects/${file}`, file].filter((place) => existsSync(path.join(engineSource, place)));

    assert.deepEqual(places, [`projects/${file}`]);
  });
}
