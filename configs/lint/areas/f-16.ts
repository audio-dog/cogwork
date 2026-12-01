import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/contracts/src/ag-ui.test.ts",
    "packages/contracts/src/board.test.ts",
    "packages/contracts/src/connection.test.ts",
    "packages/contracts/src/connection.ts",
    "packages/contracts/src/daemon-limit.test.ts",
    "packages/contracts/src/daemon.test.ts",
    "packages/contracts/src/daemon.ts",
    "packages/contracts/src/harness.test.ts",
    "packages/contracts/src/harness.ts",
    "packages/contracts/src/issue-tracker.ts",
    "packages/contracts/src/plugin.test.ts",
    "packages/contracts/src/plugin.ts",
    "packages/contracts/src/principal.ts",
    "packages/contracts/src/process-health.test.ts",
    "packages/contracts/src/provenance.ts",
    "packages/contracts/src/rpc.ts",
    "packages/contracts/src/run-plan.ts",
    "packages/contracts/src/run.test.ts",
    "packages/contracts/src/settings.ts",
    "packages/contracts/src/workflow.ts",
    "packages/contracts/src/workspace.test.ts",
    "packages/contracts/src/workspace.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
