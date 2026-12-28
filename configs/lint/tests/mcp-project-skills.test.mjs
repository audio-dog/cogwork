import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const moduleFolder = "packages/engine/src/cogwork-tools";

const toolNames = [
  "thread-list",
  "thread-read",
  "thread-start",
  "thread-send",
  "thread-stop",
  "thread-update",
  "thread-queue",
  "thread-answer",
  "thread-move",
  "thread-link",
  "mark",
  "tell-person",
  "show-html",
  "ask-person",
  "request-secret",
  "settings",
  "mcp-servers",
  "workflows",
  "runs",
  "work-items",
  "result",
  "stack-state",
  "publish-pull-request",
  "restack-pull-request",
  "thread-add-repository",
  "projects",
  "harness-accounts",
];

const engineSources = globSync("packages/engine/src/**/*.ts", { cwd: repoRoot })
  .filter((file) => !/(\.test|-fixtures)\.ts$/.test(file))
  .map((file) => ({ file, text: readFileSync(path.join(repoRoot, file), "utf8") }));

const definedNames = ({ text }) =>
  [...text.matchAll(/\bdefineTool\((?:\{\s*name: "([^"]*)")?/g)].map(([, name]) => name);

const nameFaults = (sources) =>
  sources.flatMap((source) =>
    definedNames(source)
      .filter((name) => !toolNames.includes(name) || path.basename(source.file) !== `${name}-tool.ts`)
      .map((name) => `${source.file} defines the Tool ${name}`),
  );

const outsideTheModule = (sources) =>
  sources
    .filter(({ file }) => path.dirname(file) !== moduleFolder)
    .filter((source) => definedNames(source).length > 0 || /\bconst openToolHost\b/.test(source.text))
    .map(({ file }) => file);

const importsTanStackAi = (sources) =>
  sources
    .filter(({ file }) => file.startsWith(`${moduleFolder}/`))
    .filter(({ text }) => /["']@tanstack\/ai(?:[-/][^"']*)?["']/.test(text))
    .map(({ file }) => file);

test("[TO-11] each Cogwork Tool has a name of the catalog, and its file has the same name", () => {
  assert.deepEqual(nameFaults(engineSources), []);
});

test("a Tool with a name that is not in the catalog, a different file name and a name that is not a text are faults", () => {
  const sources = [
    { file: `${moduleFolder}/mark-tool.ts`, text: 'defineTool({\n  name: "mark",' },
    { file: `${moduleFolder}/burn-tool.ts`, text: 'defineTool({ name: "burn",' },
    { file: `${moduleFolder}/runs-tool.ts`, text: 'defineTool({ name: "result",' },
    { file: `${moduleFolder}/settings-tool.ts`, text: "defineTool({ name," },
  ];

  assert.deepEqual(nameFaults(sources), [
    `${moduleFolder}/burn-tool.ts defines the Tool burn`,
    `${moduleFolder}/runs-tool.ts defines the Tool result`,
    `${moduleFolder}/settings-tool.ts defines the Tool undefined`,
  ]);
});

test("[CS-16] the Tool host and each Cogwork Tool are in the module cogwork-tools", () => {
  const files = engineSources.map(({ file }) => file);

  assert.ok(files.includes(`${moduleFolder}/tool-host.ts`));
  assert.deepEqual(outsideTheModule(engineSources), []);
});

test("a Cogwork Tool or a second Tool host outside the module is a fault", () => {
  const sources = [
    { file: "packages/engine/src/runs-tool.ts", text: 'defineTool({ name: "runs",' },
    { file: "packages/engine/src/daemon/tool-host.ts", text: "export const openToolHost = " },
    { file: "packages/engine/src/daemon/launch.ts", text: "yield* openToolHost(toolCatalog, thread)" },
    { file: `${moduleFolder}/runs-tool.ts`, text: 'defineTool({ name: "runs",' },
  ];

  assert.deepEqual(outsideTheModule(sources), [
    "packages/engine/src/runs-tool.ts",
    "packages/engine/src/daemon/tool-host.ts",
  ]);
});

test("[TO-12] no file of the module cogwork-tools imports TanStack AI", () => {
  assert.deepEqual(importsTanStackAi(engineSources), []);
});

test("an import of TanStack AI or of one of its packages in the module is a fault", () => {
  const sources = [
    { file: `${moduleFolder}/a.ts`, text: 'import { toolDefinition } from "@tanstack/ai";' },
    { file: `${moduleFolder}/b.ts`, text: 'import { x } from "@tanstack/ai-sandbox";' },
    { file: `${moduleFolder}/c.ts`, text: 'import * as Effect from "effect/Effect";' },
    { file: "packages/engine/src/provider-runner.ts", text: 'import { chat } from "@tanstack/ai";' },
  ];

  assert.deepEqual(importsTanStackAi(sources), [`${moduleFolder}/a.ts`, `${moduleFolder}/b.ts`]);
});
