import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const engineSource = path.join(repoRoot, "packages/engine/src");
const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");

const assertServedCall = (name) =>
  assert.match(
    readText("packages/contracts/src/rpc.ts"),
    new RegExp(`^  ${name},$`, "m"),
    `${name} is in no group of calls`,
  );

test("[RD-1426] the Connection records are in the module connections and not in the root", () => {
  const target = path.join(engineSource, "connections/connection.ts");

  assert.ok(existsSync(target), "connection.ts is not in connections/");
  assert.ok(
    !existsSync(path.join(engineSource, "connection.ts")),
    "connection.ts is in the root of the engine",
  );
  assert.match(readFileSync(target, "utf8"), /^export const ConnectionStore\b/m);
});

test("[RD-1502] the Control store schema has the table connections", () => {
  assert.match(
    readText("packages/engine/src/control-store-schema.ts"),
    /^export const connections = sqliteTable\(\s*"connections",/m,
  );
});

test("[RD-505] the contracts have the call GetConnections", () => {
  assertServedCall("GetConnections");
});

test("[RD-543] the contracts have the call EstablishConnection", () => {
  assertServedCall("EstablishConnection");
});

test("[RD-548] the contracts have the call ReconnectConnection", () => {
  assertServedCall("ReconnectConnection");
});

test("[RD-549] the contracts have the call RemoveConnection", () => {
  assertServedCall("RemoveConnection");
});

test("[RD-104] the Connection commands of the CLI send the three calls that change a Connection", () => {
  const commands = readText("apps/cli/src/connection-commands.ts");

  for (const call of ["EstablishConnection", "ReconnectConnection", "RemoveConnection"]) {
    assert.ok(commands.includes(`.${call}(`), `the CLI does not send ${call}`);
  }
});
