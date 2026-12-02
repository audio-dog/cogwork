import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/workflow-run-cancel.ts",
    "packages/engine/src/workflow-run-coding-template.test.ts",
    "packages/engine/src/workflow-run-documents-fixtures.ts",
    "packages/engine/src/workflow-run-fan-out.test.ts",
    "packages/engine/src/workflow-run-fixtures.ts",
    "packages/engine/src/workflow-run-hand-back.test.ts",
    "packages/engine/src/workflow-run-pending-plan.ts",
    "packages/engine/src/workflow-run-retry.test.ts",
    "packages/engine/src/workflow-run-run-plan.test.ts",
    "packages/engine/src/workflow-run-touchpoints.ts",
    "packages/engine/src/workflow-run.ts",
    "packages/engine/src/workflow.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
