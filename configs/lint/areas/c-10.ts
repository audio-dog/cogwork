import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/workflow-actions-issue.ts",
    "packages/engine/src/workflow-actions-slack.test.ts",
    "packages/engine/src/workflow-actions-slack.ts",
    "packages/engine/src/workflow-actions-source-control.test.ts",
    "packages/engine/src/workflow-actions-source-control.ts",
    "packages/engine/src/workflow-artifact-store.test.ts",
    "packages/engine/src/workflow-attention.test.ts",
    "packages/engine/src/workflow-attention.ts",
    "packages/engine/src/workflow-machine-readiness.test.ts",
    "packages/engine/src/workflow-machine-readiness.ts",
    "packages/engine/src/workflow-run-admission.test.ts",
    "packages/engine/src/workflow-run-admission.ts",
    "packages/engine/src/workflow-run-admissions-fixtures.ts",
    "packages/engine/src/workflow-run-approval.test.ts",
    "packages/engine/src/workflow-run-attempts.ts",
    "packages/engine/src/workflow-run-cancel.ts",
    "packages/engine/src/workflow-run-checkout.test.ts",
    "packages/engine/src/workflow-run-coding-template.test.ts",
    "packages/engine/src/workflow-run-documents-fixtures.ts",
    "packages/engine/src/workflow-run-engine-tools.ts",
    "packages/engine/src/workflow-run-fan-out.test.ts",
    "packages/engine/src/workflow-run-fixtures.ts",
    "packages/engine/src/workflow-run-hand-back.test.ts",
    "packages/engine/src/workflow-run-pending-plan.ts",
    "packages/engine/src/workflow-run-retry.test.ts",
    "packages/engine/src/workflow-run-run-plan.test.ts",
    "packages/engine/src/workflow-run-settled-run.test.ts",
    "packages/engine/src/workflow-run-touchpoints.ts",
    "packages/engine/src/workflow-run.ts",
    "packages/engine/src/workflow.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
