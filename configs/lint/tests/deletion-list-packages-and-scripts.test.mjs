import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import test from "node:test";

import { repoRoot } from "./rule-test-harness.mjs";

const assertFileExists = (file) => {
  assert.ok(existsSync(path.join(repoRoot, file)), `${file} is not there`);
};

test("[RD-2001] index.ts stays in packages/process-diagnostics/src", () => {
  assertFileExists("packages/process-diagnostics/src/index.ts");
});

test("[RD-2002] process-profile-protocol.ts stays in packages/process-diagnostics/src", () => {
  assertFileExists("packages/process-diagnostics/src/process-profile-protocol.ts");
});

test("[RD-2003] process-profiler.ts stays in packages/process-diagnostics/src", () => {
  assertFileExists("packages/process-diagnostics/src/process-profiler.ts");
});

test("[RD-2004] synchronous-file-writer.ts stays in packages/process-diagnostics/src", () => {
  assertFileExists("packages/process-diagnostics/src/synchronous-file-writer.ts");
});

test("[RD-2005] playwright.config.mjs stays in packages/scenarios", () => {
  assertFileExists("packages/scenarios/playwright.config.mjs");
});

test("[RD-2006] vitest.config.ts stays in packages/scenarios", () => {
  assertFileExists("packages/scenarios/vitest.config.ts");
});

test("[RD-2007, AS-7604] cogwork.mjs stays in packages/scenarios/src", () => {
  assertFileExists("packages/scenarios/src/cogwork.mjs");
});

test("[RD-2009] open.mjs stays in packages/scenarios/src", () => {
  assertFileExists("packages/scenarios/src/open.mjs");
});

test("[RD-2010] proof.ts stays in packages/scenarios/src", () => {
  assertFileExists("packages/scenarios/src/proof.ts");
});

test("[RD-2011] prove-reporter.mjs stays in packages/scenarios/src", () => {
  assertFileExists("packages/scenarios/src/prove-reporter.mjs");
});

test("[RD-2012] prove.mjs stays in packages/scenarios/src", () => {
  assertFileExists("packages/scenarios/src/prove.mjs");
});

test("[RD-2013] desktop-writes-cache-data-to-cache-folder.scenario.mjs stays in packages/scenarios/src", () => {
  assertFileExists("packages/scenarios/src/desktop-writes-cache-data-to-cache-folder.scenario.mjs");
});

test("[RD-2016] perf-campaign-context.mjs stays in configs/sensor", () => {
  assertFileExists("configs/sensor/perf-campaign-context.mjs");
});

test("[RD-2018] perf-campaign.mjs stays in configs/sensor", () => {
  assertFileExists("configs/sensor/perf-campaign.mjs");
});

test("[RD-2019] process-pressure-sampler.mjs stays in configs/sensor", () => {
  assertFileExists("configs/sensor/process-pressure-sampler.mjs");
});

test("[RD-2020] check-file-tokens.mjs stays in scripts", () => {
  assertFileExists("scripts/check-file-tokens.mjs");
});

test("[RD-2021] claude-worktree-setup.mjs stays in scripts", () => {
  assertFileExists("scripts/claude-worktree-setup.mjs");
});

test("[RD-2022] format-edited-files.mjs stays in scripts", () => {
  assertFileExists("scripts/format-edited-files.mjs");
});

test("[RD-2023] install-commit-hook.mjs stays in scripts", () => {
  assertFileExists("scripts/install-commit-hook.mjs");
});

test("[RD-2025] setup-worktree.mjs stays in scripts", () => {
  assertFileExists("scripts/setup-worktree.mjs");
});

test("[RD-2026] vendor.mjs stays in scripts", () => {
  assertFileExists("scripts/vendor.mjs");
});
