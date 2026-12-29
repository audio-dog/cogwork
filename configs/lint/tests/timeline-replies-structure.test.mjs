import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const rendererHas = (file) => existsSync(path.join(repoRoot, "apps/desktop/src/renderer/src", file));

test("[RD-830] safe-href.ts is in features/thread and not in the flat features folder", () => {
  assert.equal(rendererHas("features/thread/safe-href.ts"), true);
  assert.equal(rendererHas("features/safe-href.ts"), false);
});
