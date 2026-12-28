import assert from "node:assert/strict";
import { globSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const sourceFilesWith = (root, packages, hasFault) =>
  globSync(`packages/${packages}/src/**/*.ts`, { cwd: root })
    .filter((file) => hasFault(readFileSync(path.join(root, file), "utf8")))
    .toSorted();

const contractFilesWithStructuredOutput = (root) =>
  sourceFilesWith(root, "harness", (text) => /\bstructuredOutput\b/.test(text));

const structuredOutputDeclaration = /\bstructuredOutput["']?:\s*(?:(?:true|false)\b|["'`])/;

const adapterFilesThatDeclareStructuredOutput = (root) =>
  sourceFilesWith(root, "harness-{claude,codex,cursor}", (text) => structuredOutputDeclaration.test(text));

const commentLine = /^\s*(?:\/\/|\/?\*)/;

const filesWithHarnessCase = (root, caseId) =>
  sourceFilesWith(root, "harness-testing", (text) =>
    text.split("\n").some((line) => line.includes(caseId) && !commentLine.test(line)),
  );

const temporaryRootWith = (t, files) => {
  const root = mkdtempSync(path.join(tmpdir(), "cogwork-harness-test-cases-"));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  Object.entries(files).forEach(([file, text]) => {
    mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    writeFileSync(path.join(root, file), text, "utf8");
  });
  return root;
};

test("[AS-7702] no adapter declares structured output, and the case HT-1-01 does not exist", () => {
  assert.deepEqual(contractFilesWithStructuredOutput(repoRoot), []);
  assert.deepEqual(adapterFilesThatDeclareStructuredOutput(repoRoot), []);
  assert.deepEqual(filesWithHarnessCase(repoRoot, "HT-1-01"), []);
});

test("the name structuredOutput in the contract of an adapter is a fault", (t) => {
  const root = temporaryRootWith(t, {
    "packages/harness/src/capabilities/profile.ts": "export interface Profile { structuredOutput: Mode }\n",
    "packages/harness/src/index.ts": "export {};\n",
  });

  assert.deepEqual(contractFilesWithStructuredOutput(root), ["packages/harness/src/capabilities/profile.ts"]);
});

test("an adapter that gives structuredOutput a literal is a fault, and one that uses a schema is not", (t) => {
  const root = temporaryRootWith(t, {
    "packages/harness-claude/src/adapter.ts": "export const capabilities = { structuredOutput: true };\n",
    "packages/harness-codex/src/adapter.ts": "export const capabilities = { structuredOutput: false };\n",
    "packages/harness-cursor/src/adapter.ts": 'export const capabilities = { structuredOutput: "native" };\n',
    "packages/harness-codex/src/title.ts": "export const request = { prompt, outputSchema: titleSchema };\n",
    "packages/harness-cursor/src/title.ts":
      'export const title = result.ok ? result.structuredOutput : "Untitled";\n',
  });

  assert.deepEqual(adapterFilesThatDeclareStructuredOutput(root), [
    "packages/harness-claude/src/adapter.ts",
    "packages/harness-codex/src/adapter.ts",
    "packages/harness-cursor/src/adapter.ts",
  ]);
});

test("a case with the ID is a fault, and a comment with the ID is not", (t) => {
  const root = temporaryRootWith(t, {
    "packages/harness-testing/src/cases/results.ts": 'harnessCase("HT-1-01: a result has a schema", run);\n',
    "packages/harness-testing/src/cases/turns.ts":
      '// HT-1-01 is not built.\nharnessCase("HT-1-02: a turn ends", run);\n',
  });

  assert.deepEqual(filesWithHarnessCase(root, "HT-1-01"), ["packages/harness-testing/src/cases/results.ts"]);
});
