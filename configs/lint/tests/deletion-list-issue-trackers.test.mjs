import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const engineSource = path.join(repoRoot, "packages/engine/src");
const contractsSource = path.join(repoRoot, "packages/contracts/src");

const assertMovedToIssueTracker = (file, exportedDeclaration) => {
  const target = path.join(engineSource, "issue-tracker", file);

  assert.ok(existsSync(target), `${file} is not in issue-tracker/`);
  assert.ok(!existsSync(path.join(engineSource, file)), `${file} is in the root of the engine`);
  assert.match(readFileSync(target, "utf8"), exportedDeclaration);
};

test("[RD-1442] the Issue tracker port is in the module issue-tracker and exports the read port", () => {
  assertMovedToIssueTracker("issue-tracker.ts", /^export class IssueTracker\b/m);
});

test("[RD-1443] the router is in the module issue-tracker and exports route", () => {
  assertMovedToIssueTracker("issue-tracker-router.ts", /^export const route\b/m);
});

test("[RD-312] the error of the Issue tracker port stays in the contracts", () => {
  assert.ok(existsSync(path.join(contractsSource, "issue-tracker.ts")));
});

test("[RD-323] the Work item stays in the contracts", () => {
  assert.ok(existsSync(path.join(contractsSource, "work-item.ts")));
});
