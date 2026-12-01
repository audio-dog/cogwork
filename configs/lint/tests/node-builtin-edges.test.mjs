import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const edgeModules = ["apps/cli/src/node-fs.ts", "apps/cli/src/node-http.ts"];

// The bracket keeps this file out of its own match.
const suppressionPattern = "nodeBuiltinImport:of[f]";

const suppressedFiles = () =>
  spawnSync("git", ["grep", "-l", "-e", suppressionPattern], { cwd: repoRoot, encoding: "utf8" })
    .stdout.split("\n")
    .filter(Boolean)
    .toSorted();

const importedBuiltins = (file) =>
  [...readFileSync(path.join(repoRoot, file), "utf8").matchAll(/from\s+["']node:([\w/]+)["']/g)].map(
    ([, builtin]) => builtin,
  );

test("only the edge modules suppress the Node built-in import rule (ADR 0041)", () => {
  assert.deepEqual(suppressedFiles(), edgeModules);
});

test("each edge module is named for the one Node built-in it imports", () => {
  const misnamed = edgeModules.filter((file) => {
    const builtins = importedBuiltins(file);
    return builtins.length !== 1 || path.basename(file) !== `node-${builtins[0]}.ts`;
  });

  assert.deepEqual(misnamed, []);
});
