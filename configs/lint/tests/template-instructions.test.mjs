import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const templates = [
  "triage",
  "implement",
  "follow-up",
  "stacked-implement",
  "stacked-follow-up",
  "granola-to-issue",
].flatMap((name) => [`template-${name}-github.md`, `template-${name}-linear.md`]);

const textsThatWentWithTheRework = [
  "worktree-setup",
  "GH_TOKEN",
  "deny rule",
  "sandbox limit",
  "remaining-work question",
  "create-issue",
];

const namesOfTheInstructionsPackage = [
  "operating-instructions",
  "INSTRUCTIONS.md",
  "LOCAL-GATE.md",
  "TEST-VALUE.md",
  "AGENT-BRIEF.md",
  "OUT-OF-SCOPE.md",
  "INTEGRATE-BASE.md",
  "STACK-RULES.md",
];

const templatesWith = (words) =>
  templates.flatMap((file) => {
    const text = readFileSync(path.join(repoRoot, "packages/engine/src/workflows", file), "utf8");
    return words.filter((word) => text.includes(word)).map((word) => `${file}: ${word}`);
  });

test("[MA-326] no template tells the agent about a tool, a sandbox or a question that the rework removes", () => {
  assert.deepEqual(templatesWith(textsThatWentWithTheRework), []);
});

test("[WM-23] no template names a file of the Operating-instructions package", () => {
  assert.deepEqual(templatesWith(namesOfTheInstructionsPackage), []);
});
