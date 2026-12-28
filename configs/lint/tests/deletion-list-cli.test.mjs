import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const cliRoot = path.join(repoRoot, "apps/cli");
const { dependencies } = JSON.parse(readFileSync(path.join(cliRoot, "package.json"), "utf8"));

const assertSourceFile = (file) => {
  assert.ok(existsSync(path.join(cliRoot, "src", file)), `apps/cli/src/${file} is not there`);
};

const assertDependencies = (names) => {
  const missing = names.filter((name) => !Object.hasOwn(dependencies, name));
  assert.deepEqual(missing, [], "packages that are not in dependencies of apps/cli/package.json");
};

test("[RD-103] commands.ts stays in apps/cli/src", () => {
  assertSourceFile("commands.ts");
});

test("[RD-108, RD-220] data-folder.ts stays in apps/cli/src", () => {
  assertSourceFile("data-folder.ts");
});

test("[RD-120, RD-219] main.ts stays in apps/cli/src", () => {
  assertSourceFile("main.ts");
});

test("[RD-122, RD-216] node-fs.ts stays in apps/cli/src", () => {
  assertSourceFile("node-fs.ts");
});

test("[RD-126, RD-210] performance-health.ts stays in apps/cli/src", () => {
  assertSourceFile("performance-health.ts");
});

test("[RD-132] plugin-commands.ts stays in apps/cli/src", () => {
  assertSourceFile("plugin-commands.ts");
});

test("[RD-133] process-profile-ipc.ts stays in apps/cli/src", () => {
  assertSourceFile("process-profile-ipc.ts");
});

test("[RD-145, RD-208] telemetry.ts stays in apps/cli/src", () => {
  assertSourceFile("telemetry.ts");
});

test("[RD-146] terminal-text.ts stays in apps/cli/src", () => {
  assertSourceFile("terminal-text.ts");
});

test("[RD-211] login.ts stays in apps/cli/src", () => {
  assertSourceFile("login.ts");
});

test("[RD-218] rpc.ts stays in apps/cli/src", () => {
  assertSourceFile("rpc.ts");
});

test("[RD-236] rpc.ts exports the client layer, the deadline layer and DaemonClient", () => {
  const rpc = readFileSync(path.join(cliRoot, "src/rpc.ts"), "utf8");

  assert.match(rpc, /^export const clientLayer\b/m);
  assert.match(rpc, /^export const daemonRpcDeadlineLayer\b/m);
  assert.match(rpc, /^export class DaemonClient\b/m);
});

test("[RD-1938] the CLI depends on the contracts, the engine and effect", () => {
  assertDependencies(["@cogwork/contracts", "@cogwork/engine", "effect"]);
});

test("[RD-1939] the CLI depends on the process diagnostics", () => {
  assertDependencies(["@cogwork/process-diagnostics"]);
});

test("[RD-1940] the CLI depends on the Node platform of Effect", () => {
  assertDependencies(["@effect/platform-node"]);
});

test("[RD-1942] the CLI depends on the MCP SDK", () => {
  assertDependencies(["@modelcontextprotocol/sdk"]);
});

test("[RD-1943] the CLI depends on the OpenTelemetry layers, exporters and SDKs", () => {
  assertDependencies([
    "@effect/opentelemetry",
    "@opentelemetry/exporter-logs-otlp-http",
    "@opentelemetry/exporter-metrics-otlp-http",
    "@opentelemetry/exporter-trace-otlp-http",
    "@opentelemetry/sdk-logs",
    "@opentelemetry/sdk-metrics",
    "@opentelemetry/sdk-trace",
  ]);
});

test("[RD-1944] the CLI depends on the OpenTelemetry API and resources", () => {
  assertDependencies(["@opentelemetry/api", "@opentelemetry/resources"]);
});
