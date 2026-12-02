import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/workflow-action-plan.ts",
    "packages/engine/src/workflow-actions-cogwork.ts",
    "packages/engine/src/workflow-actions-issue.test.ts",
    "packages/engine/src/workflow-actions-issue.ts",
    "packages/engine/src/workflow-actions-slack.ts",
    "packages/engine/src/workflow-actions-source-control.ts",
    "packages/engine/src/workflow-attention.test.ts",
    "packages/engine/src/workflow-attention.ts",
    "packages/engine/src/workflow-machine-readiness.test.ts",
    "packages/engine/src/workflow-notification.ts",
    "packages/engine/src/workflow-options.ts",
    "packages/engine/src/workflow-run-admission.test.ts",
    "packages/engine/src/workflow-run-attempts.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
