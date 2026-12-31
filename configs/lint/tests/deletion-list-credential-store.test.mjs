import assert from "node:assert/strict";
import { globSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

test("[RD-1428, RD-1429, RD-1430] the Credential store is in the module connections, and not in the root", () => {
  const places = globSync("{,connections/}credential-store{,-file,-resolution}.ts", {
    cwd: path.join(repoRoot, "packages/engine/src"),
  });

  assert.deepEqual(places.sort(), [
    "connections/credential-store-file.ts",
    "connections/credential-store-resolution.ts",
    "connections/credential-store.ts",
  ]);
});
