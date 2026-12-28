import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const nextPhaseDocuments = ["docs/spec/next-phase.md", "docs/spec/next-phase-decision-log.md"];

const nextPhaseFaults = (files) => ({
  missing: nextPhaseDocuments.filter((file) => !files.includes(file)),
  unexpected: files.filter(
    (file) => file.startsWith("docs/spec/next-phase-") && !nextPhaseDocuments.includes(file),
  ),
});

test("[PD-13] the next-phase snapshot has only its index and its Decision log", () => {
  const files = execFileSync("git", ["ls-files", "docs/spec"], { cwd: repoRoot, encoding: "utf8" }).split(
    "\n",
  );

  assert.deepEqual(nextPhaseFaults(files), { missing: [], unexpected: [] });
});

test("a missing index, a missing Decision log and a different next-phase file are faults", () => {
  const files = ["docs/spec/next-phase-roadmap.md", "docs/spec/desktop-shell-revamp.md"];

  assert.deepEqual(nextPhaseFaults(files), {
    missing: ["docs/spec/next-phase.md", "docs/spec/next-phase-decision-log.md"],
    unexpected: ["docs/spec/next-phase-roadmap.md"],
  });
});
