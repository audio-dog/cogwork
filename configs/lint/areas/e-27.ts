import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/registry.ts",
    "packages/engine/src/replay-harness.test.ts",
    "packages/engine/src/replay-harness.ts",
    "packages/engine/src/run-control.test.ts",
    "packages/engine/src/run-control.ts",
    "packages/engine/src/run-ledger.test.ts",
    "packages/engine/src/run-ledger.ts",
    "packages/engine/src/run-plan-resolution.test.ts",
    "packages/engine/src/run-recorder.test.ts",
    "packages/engine/src/scheduler.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
