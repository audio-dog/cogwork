import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const readSources = (pattern) =>
  globSync(pattern, { cwd: repoRoot }).map((file) => ({ file, text: readText(file) }));

const adapterFolder = "packages/harness/src/adapter";
const contractFile = `${adapterFolder}/adapter-contract.ts`;
const manifest = JSON.parse(readText("packages/harness/package.json"));
const sources = readSources("packages/harness/**/*.ts").filter(({ file }) => !file.includes("node_modules"));
const adapterSources = readSources(`${adapterFolder}/*.ts`);
const contract = readText(contractFile);

const withoutComments = (text) => text.replaceAll(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "");

const importPattern = /(?:import|export)\s+(type\s+)?([^;]*?)\s*from\s+"([^"]+)"|import\s*\(?\s*"([^"]+)"/g;

const importsOf = (text) =>
  [...withoutComments(text).matchAll(importPattern)].map(([, type, names, from, bare]) => ({
    isTypeOnly: type !== undefined,
    names: names ?? "",
    from: from ?? bare,
  }));

const membersOf = (text, name) =>
  withoutComments(text).match(
    new RegExp(String.raw`^export interface ${name}\b[^{]*\{([\s\S]*?)^\}`, "m"),
  )?.[1];

const toolPackages = ["@cogwork/test-config", "@cogwork/types-config"];

const leavesThePackage = ({ file, from }) =>
  from.startsWith(".") && !path.join(path.dirname(file), from).startsWith("packages/harness/");

const isOtherWorkspacePackage = (name) => name.startsWith("@cogwork/") && name !== "@cogwork/contracts";

const workspaceImportFaults = ({ manifest, sources }) => [
  ...Object.keys(manifest.dependencies ?? {}).filter(isOtherWorkspacePackage),
  ...Object.keys(manifest.devDependencies ?? {}).filter(
    (name) => isOtherWorkspacePackage(name) && !toolPackages.includes(name),
  ),
  ...sources.flatMap(({ file, text }) =>
    importsOf(text)
      .filter(({ from }) => isOtherWorkspacePackage(from) || leavesThePackage({ file, from }))
      .filter(({ from }) => !(file.endsWith("vitest.config.ts") && toolPackages.includes(from)))
      .map(({ from }) => `${file} imports ${from}`),
  ),
];

test("[CS-01] the package harness imports only contracts of the workspace packages", () => {
  assert.deepEqual(workspaceImportFaults({ manifest, sources }), []);
});

test("a dependency on the engine, an import of it and a path out of the package are faults", () => {
  const faults = workspaceImportFaults({
    manifest: {
      dependencies: { "@cogwork/contracts": "workspace:*", "@cogwork/engine": "workspace:*" },
      devDependencies: { "@cogwork/test-config": "workspace:*", "@cogwork/scenarios": "workspace:*" },
    },
    sources: [
      {
        file: "packages/harness/src/adapter/adapter-contract.ts",
        text: 'import type { RunPlan } from "@cogwork/engine";\nimport { a } from "../../../engine/src/a";\nimport { b } from "./b";',
      },
      { file: "packages/harness/vitest.config.ts", text: 'export { default } from "@cogwork/test-config";' },
    ],
  });

  assert.deepEqual(faults, [
    "@cogwork/engine",
    "@cogwork/scenarios",
    "packages/harness/src/adapter/adapter-contract.ts imports @cogwork/engine",
    "packages/harness/src/adapter/adapter-contract.ts imports ../../../engine/src/a",
  ]);
});

const membersWithAProcess = (text) =>
  ["HarnessAdapter", "HarnessConnection"].filter((name) => {
    const members = membersOf(text, name);
    return members === undefined || /\bHarnessProcess\b|\bstartProcess\b|\bpid\b/.test(members);
  });

test("[CS-03] no member of an adapter or of a connection requires a child process", () => {
  assert.deepEqual(membersWithAProcess(contract), []);
  assert.match(membersOf(contract, "ConnectInput") ?? "", /readonly startProcess:/);
});

test("a connection with a process and an adapter that is not there are faults", () => {
  const text = "export interface HarnessConnection {\n  readonly process: HarnessProcess;\n}\n";

  assert.deepEqual(membersWithAProcess(text), ["HarnessAdapter", "HarnessConnection"]);
});

const processModule = /^(?:node:)?child_process$|^effect\/process|^@effect\/platform/;

const processStarts = (sources) =>
  sources.flatMap(({ file, text }) =>
    importsOf(text)
      .filter(({ from, isTypeOnly }) => processModule.test(from) && !isTypeOnly)
      .map(({ from }) => `${file} imports ${from}`),
  );

const withoutTests = (sources) => sources.filter(({ file }) => !file.endsWith(".test.ts"));

test("[CX-07] no file of the adapter contract can start a process: the owner of the process gives it", () => {
  assert.notDeepEqual(adapterSources, []);
  assert.deepEqual(processStarts(withoutTests(adapterSources)), []);
});

test("an import of a value that starts a process is a fault, and an import of a type is not", () => {
  const sources = [
    { file: "a.ts", text: 'import { spawn } from "node:child_process";' },
    { file: "b.ts", text: 'import * as ChildProcess from "effect/process/ChildProcess";' },
    { file: "c.ts", text: 'import type { ExitStatus } from "effect/process/ChildProcessSpawner";' },
  ];

  assert.deepEqual(processStarts(sources), [
    "a.ts imports node:child_process",
    "b.ts imports effect/process/ChildProcess",
  ]);
});

const heldByTheAdapter = (text) =>
  (membersOf(text, "HarnessAdapter") ?? "HarnessAdapter is not there")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => /^(?:readonly )?\w+\??:\s*(?:HarnessConnection|HarnessProcess|Ref|Map)\b/.test(line));

const adapterTakesAConnection = (text) =>
  /readonly capabilities: \(connection: HarnessConnection \| null\)/.test(
    membersOf(text, "HarnessAdapter") ?? "",
  );

test("[PO-15] an adapter holds no connection, no process and no state: a call gives it the connection", () => {
  assert.deepEqual(heldByTheAdapter(contract), []);
  assert.equal(adapterTakesAConnection(contract), true);
});

test("an adapter that holds its connection is a fault", () => {
  const text =
    "export interface HarnessAdapter {\n  readonly live: HarnessConnection;\n  readonly sessions: Map<string, string>;\n}\n";

  assert.deepEqual(heldByTheAdapter(text), [
    "readonly live: HarnessConnection;",
    "readonly sessions: Map<string, string>;",
  ]);
  assert.equal(adapterTakesAConnection(text), false);
});

const toolFaults = (text) => [
  ...importsOf(text)
    .filter(({ names, from }) => from.startsWith("@tanstack/") && /tool/i.test(names))
    .map(({ names }) => `imports ${names}`),
  ...[...withoutComments(text).matchAll(/\breadonly (\w*tools?)\??:/gi)].map(([, name]) => `has ${name}`),
];

test("[PO-51] no member of the adapter contract gives a tool to chat()", () => {
  assert.deepEqual(toolFaults(contract), []);
});

test("a member with tools and a tool type of TanStack AI are faults, and the id of a tool call is not", () => {
  const text =
    'import type { AnyTool } from "@tanstack/ai";\nexport interface Turn {\n  readonly tools: ReadonlyArray<AnyTool>;\n  readonly toolCallId: string;\n}\n';

  assert.deepEqual(toolFaults(text), ["imports { AnyTool }", "has tools"]);
});

const namesOfTheOldContract = (text) =>
  withoutComments(text).match(/structuredOutput|policyProfile|OperationPolicyProfile|posture|RunPlan/gi) ??
  [];

test("[RD-1601] the adapter contract has no structured output, policy profile, posture check or Run plan", () => {
  assert.deepEqual(namesOfTheOldContract(contract), []);
});

test("the names of the old Harness contract are faults", () => {
  assert.deepEqual(namesOfTheOldContract("unsupportedPosture(plan: RunPlan)\nstructuredOutput: string"), [
    "Posture",
    "RunPlan",
    "structuredOutput",
  ]);
});

const contractsThatStay = [
  "HarnessState",
  "HarnessModelOptionDescriptor",
  "HarnessCatalogChoice",
  "HarnessManagedCatalogModel",
  "HarnessManagedCatalog",
  "HarnessOptionCatalog",
  "HarnessCatalog",
  "HarnessReadinessItem",
  "HarnessReadiness",
];

const capabilityPlaceFaults = ({ contracts, capabilities }) => [
  ...contractsThatStay.flatMap((name) =>
    new RegExp(String.raw`^export (?:const|class) ${name}\b`, "m").test(contracts)
      ? []
      : [`contracts does not export ${name}`],
  ),
  ...(/capabilit/i.test(contracts) ? ["contracts holds capabilities"] : []),
  ...(membersOf(capabilities, "HarnessCapabilities") === undefined
    ? ["harness does not hold HarnessCapabilities"]
    : []),
];

test("[RD-403] harness holds the declared capabilities, and contracts keeps the state and the catalog", () => {
  const faults = capabilityPlaceFaults({
    contracts: withoutComments(readText("packages/contracts/src/harness.ts")),
    capabilities: readText(`${adapterFolder}/capabilities.ts`),
  });

  assert.deepEqual(faults, []);
});

test("capabilities in contracts and a class that contracts lost are faults", () => {
  const contracts = contractsThatStay
    .slice(1)
    .map((name) => `export const ${name} = 1;`)
    .join("\n");

  assert.deepEqual(
    capabilityPlaceFaults({ contracts: `${contracts}\nconst capabilities = 1;`, capabilities: "" }),
    [
      "contracts does not export HarnessState",
      "contracts holds capabilities",
      "harness does not hold HarnessCapabilities",
    ],
  );
});
