import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const handoffFolder = path.join(repoRoot, "packages/harness/src/handoff");
const selectionFiles = ["handoff-selection.ts", "handoff-text.ts", "handoff-budget.ts"];

const importStatement =
  /^\s*(?:import|export)\s+(?<typeOnly>type\s)?(?:[^"';]*?\sfrom\s+)?["'](?<source>[^"']+)["']|\b(?:import|require)\(\s*["'](?<called>[^"']+)["']/gm;

const importsOf = (text) =>
  [...text.matchAll(importStatement)].map(({ groups }) => ({
    source: groups.source ?? groups.called,
    typeOnly: groups.typeOnly !== undefined,
  }));

const isFileOfTheFolder = (source) => /^\.\/[^/]+$/.test(source);
const isContractsType = ({ source, typeOnly }) => typeOnly && source === "@cogwork/contracts";

const selectionImportFaults = (text) =>
  importsOf(text)
    .filter((imported) => !isFileOfTheFolder(imported.source) && !isContractsType(imported))
    .map(({ source }) => source);

const modelPackages = [
  /^@tanstack\/ai(?:-[^/]+)?(?:\/|$)/,
  /^@cogwork\/harness-/,
  /^@anthropic-ai\//,
  /^@openai\//,
  /^openai(?:\/|$)/,
  /^@google\/genai(?:\/|$)/,
  /^@openrouter\//,
  /^@cursor\//,
  /^@ai-sdk\//,
  /^ai(?:\/|$)/,
];

const modelImportFaults = (text) =>
  importsOf(text)
    .filter(({ source, typeOnly }) => !typeOnly && modelPackages.some((name) => name.test(source)))
    .map(({ source }) => source);

const faultsByFile = (files, faultsOf) =>
  files.flatMap((file) =>
    faultsOf(readFileSync(path.join(handoffFolder, file), "utf8")).map((source) => `${file}: ${source}`),
  );

test("[CS-08, PH-23] the files of the portable handoff selection are in one folder and import only its files and types of contracts", () => {
  assert.deepEqual(
    selectionFiles.filter((file) => !existsSync(path.join(handoffFolder, file))),
    [],
  );
  assert.deepEqual(faultsByFile(selectionFiles, selectionImportFaults), []);
});

test("[PH-23, CS-08] no file of the portable handoff folder imports a value that can call a model", () => {
  assert.deepEqual(faultsByFile(globSync("**/*.ts", { cwd: handoffFolder }), modelImportFaults), []);
});

test("a value of contracts, a file of a different folder and a package are faults of a selection file", () => {
  const text = `import type { ThreadId } from "@cogwork/contracts";
import { ThreadCursor } from "@cogwork/contracts";
import {
  type HandoffItem,
  itemReference,
} from "./handoff-selection";
export { host } from "../host";
import "effect";
const fs = await import("node:fs");
`;

  assert.deepEqual(selectionImportFaults(text), ["@cogwork/contracts", "../host", "effect", "node:fs"]);
});

test("a value of TanStack AI, of an adapter and of an SDK of a model is a fault, and a type is not", () => {
  const text = `import type { UIMessage } from "@tanstack/ai/client";
import { chat } from "@tanstack/ai";
import { openaiText } from "@tanstack/ai-openai";
import { adapter } from "@cogwork/harness-codex";
import Anthropic from "@anthropic-ai/sdk";
import { ThreadId } from "@cogwork/contracts";
`;

  assert.deepEqual(modelImportFaults(text), [
    "@tanstack/ai",
    "@tanstack/ai-openai",
    "@cogwork/harness-codex",
    "@anthropic-ai/sdk",
  ]);
});
