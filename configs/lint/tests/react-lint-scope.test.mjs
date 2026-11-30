import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import oxlintConfig from "../../../oxlint.config.ts";
import { repoRoot } from "./rule-test-harness.mjs";

// The useEffect restriction is scoped to the current React packages. Widen its oxlint.config.ts
// override when another package adopts React.
test("the useEffect restriction's scope covers every file that imports React", () => {
  const useEffectScope = oxlintConfig.overrides.find((override) => "no-restricted-imports" in override.rules);
  const scopedPrefixes = useEffectScope.files.map((include) => include.replace(/\*+$/, ""));

  const tracked = spawnSync("git", ["ls-files", "*.ts", "*.tsx", "*.js", "*.jsx", "*.mjs", "*.cjs"], {
    cwd: repoRoot,
    encoding: "utf8",
  })
    .stdout.split("\n")
    .filter(Boolean)
    .filter((file) => !file.startsWith("configs/lint/tests/fixtures/"));
  const importsReact = tracked.filter((file) =>
    /\bfrom\s+["']react["']/.test(readFileSync(path.join(repoRoot, file), "utf8")),
  );
  const unscoped = importsReact.filter((file) => !scopedPrefixes.some((prefix) => file.startsWith(prefix)));

  assert.notEqual(importsReact.length, 0, "expected to find files importing React");
  assert.deepEqual(unscoped, []);
});
