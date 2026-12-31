import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const contractsSource = path.join(repoRoot, "packages/contracts/src");

const assertFileIsThere = (file) =>
  assert.ok(existsSync(path.join(contractsSource, file)), `${file} is not in packages/contracts/src`);

const assertRpcIsThere = (name) => {
  const rpcContract = readFileSync(path.join(contractsSource, "rpc.ts"), "utf8");

  assert.ok(rpcContract.includes(`Rpc.make("${name}"`), `rpc.ts has no RPC ${name}`);
};

test("[RD-312] the contracts keep issue-tracker.ts", () => assertFileIsThere("issue-tracker.ts"));

test("[RD-315] the contracts keep principal.ts", () => assertFileIsThere("principal.ts"));

test("[RD-316] the contracts keep provenance.ts", () => assertFileIsThere("provenance.ts"));

test("[RD-317] the contracts keep resource-reference.ts", () => assertFileIsThere("resource-reference.ts"));

test("[RD-323] the contracts keep work-item.ts", () => assertFileIsThere("work-item.ts"));

test("[RD-333] the contracts keep schema-rejection-fixtures.ts", () =>
  assertFileIsThere("schema-rejection-fixtures.ts"));

test("[RD-502] the RPC contract keeps GetMetrics", () => assertRpcIsThere("GetMetrics"));

test("[RD-533] the RPC contract keeps ReportProcessHealth", () => assertRpcIsThere("ReportProcessHealth"));

test("[RD-541] the RPC contract keeps InstallPlugin", () => assertRpcIsThere("InstallPlugin"));

test("[RD-542] the RPC contract keeps UninstallPlugin", () => assertRpcIsThere("UninstallPlugin"));
