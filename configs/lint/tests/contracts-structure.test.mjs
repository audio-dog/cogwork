import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const { dependencies } = JSON.parse(readText("packages/contracts/package.json"));

const requiredDependencies = ["effect", "@tanstack/ai"];

const dependencyFaults = (dependencies) => [
  ...requiredDependencies.flatMap((name) =>
    dependencies[name] === undefined ? [`contracts does not depend on ${name}`] : [],
  ),
  ...Object.entries(dependencies).flatMap(([name, version]) =>
    name === "@tanstack/ai-harness" || version.startsWith("workspace:")
      ? [`contracts depends on ${name}`]
      : [],
  ),
];

test("[CS-05, RD-1946] contracts depends on effect and @tanstack/ai, and on no package of the workspace", () => {
  assert.deepEqual(dependencyFaults(dependencies), []);
});

test("a missing dependency, the harness package and a workspace package are faults", () => {
  const faults = dependencyFaults({
    effect: "catalog:effect",
    "@tanstack/ai-harness": "catalog:",
    "@cogwork/engine": "workspace:*",
  });

  assert.deepEqual(faults, [
    "contracts does not depend on @tanstack/ai",
    "contracts depends on @tanstack/ai-harness",
    "contracts depends on @cogwork/engine",
  ]);
});

test("[CS-05] the fold of a thread is in its module folder of contracts", () => {
  assert.ok(existsSync(path.join(repoRoot, "packages/contracts/src/thread/thread-fold.ts")));
});

test("[RD-1924] the catalog has @tanstack/ai, and contracts takes it from there", () => {
  assert.match(readText("pnpm-workspace.yaml"), /^catalog:\n(?: .*\n)*? {2}"@tanstack\/ai": /m);
  assert.equal(dependencies["@tanstack/ai"], "catalog:");
});
