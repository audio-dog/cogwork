import assert from "node:assert/strict";
import { existsSync, globSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const readText = (file) => readFileSync(path.join(repoRoot, file), "utf8");
const isInRepo = (file) => existsSync(path.join(repoRoot, file));

const moveFaults = (isPresent, { file, from, to }) => [
  ...(isPresent(`${to}/${file}`) ? [] : [`${to} has no ${file}`]),
  ...(isPresent(`${from}/${file}`) ? [`${from} still has ${file}`] : []),
];

const exportFaults = (source, { stays, goes }) => [
  ...(source.includes(`export const ${stays} =`) ? [] : [`${stays} is not exported`]),
  ...(source.includes(goes) ? [`${goes} is there`] : []),
];

const importsEngine = (source) => /["']@cogwork\/engine["'/]/.test(source);

const claudeMove = (file) => ({ file, from: "packages/claude-code", to: "packages/harness-claude" });
const codexMove = (file) => ({ file, from: "packages/codex-cli", to: "packages/harness-codex" });
const cursorMove = (file) => ({ file, from: "packages/cursor-acp", to: "packages/harness-cursor" });

test("[RD-1906] the model file of Claude Code is in harness-claude, without the model levels", () => {
  assert.deepEqual(moveFaults(isInRepo, claudeMove("src/model.ts")), []);
  assert.deepEqual(
    exportFaults(readText("packages/harness-claude/src/model.ts"), {
      stays: "claudeNativeSelection",
      goes: "claudeModelLevels",
    }),
    [],
  );
});

test("[RD-1907] the model catalog of Claude Code is in harness-claude", () => {
  assert.deepEqual(moveFaults(isInRepo, claudeMove("src/models.generated.ts")), []);
});

test("[RD-1908] the script that writes the model catalog of Claude Code is in harness-claude", () => {
  assert.deepEqual(moveFaults(isInRepo, claudeMove("scripts/sync-models.ts")), []);
});

test("[RD-1912] the model file of Codex is in harness-codex, without the model levels", () => {
  assert.deepEqual(moveFaults(isInRepo, codexMove("src/model.ts")), []);
  assert.deepEqual(
    exportFaults(readText("packages/harness-codex/src/model.ts"), {
      stays: "codexNativeEffort",
      goes: "codexModelLevels",
    }),
    [],
  );
});

test("[RD-1913] the model catalog of Codex is in harness-codex", () => {
  assert.deepEqual(moveFaults(isInRepo, codexMove("src/models.generated.ts")), []);
});

test("[RD-1917] the model file of Cursor is in harness-cursor, without the model flag", () => {
  assert.deepEqual(moveFaults(isInRepo, cursorMove("src/model.ts")), []);
  assert.deepEqual(
    exportFaults(readText("packages/harness-cursor/src/model.ts"), {
      stays: "cursorNativeModelId",
      goes: "cursorModelFlag",
    }),
    [],
  );
});

test("[RD-1918] the model catalog of Cursor is in harness-cursor", () => {
  assert.deepEqual(moveFaults(isInRepo, cursorMove("src/models.generated.ts")), []);
});

test("[RD-1919] the script that writes the model catalog of Cursor is in harness-cursor", () => {
  assert.deepEqual(moveFaults(isInRepo, cursorMove("scripts/sync-models.ts")), []);
});

test("no source file of harness-claude, harness-codex and harness-cursor imports the engine", () => {
  const sources = globSync("packages/harness-{claude,codex,cursor}/{src,scripts}/**/*.{ts,mjs}", {
    cwd: repoRoot,
  });

  assert.notEqual(sources.length, 0);
  assert.deepEqual(
    sources.filter((file) => importsEngine(readText(file))),
    [],
  );
});

test("a file in the old package, a missing export, model levels and an engine import are faults", () => {
  const move = { file: "src/model.ts", from: "packages/old", to: "packages/new" };
  const isPresent = (file) => file === "packages/old/src/model.ts";
  const source = 'import type { SubagentRunner } from "@cogwork/engine";\nexport const levels = {};';

  assert.deepEqual(moveFaults(isPresent, move), [
    "packages/new has no src/model.ts",
    "packages/old still has src/model.ts",
  ]);
  assert.deepEqual(exportFaults(source, { stays: "nativeSelection", goes: "levels" }), [
    "nativeSelection is not exported",
    "levels is there",
  ]);
  assert.equal(importsEngine(source), true);
  assert.equal(importsEngine('import "@cogwork/engine/harness";'), true);
  assert.equal(importsEngine('import "@cogwork/contracts";'), false);
});
