import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/engine/src/workflow-actions-source-control.test.ts",
    "packages/engine/src/workflow-actions-source-control.ts",
    "packages/engine/src/workflow-artifact-store.ts",
    "packages/engine/src/workflow-attention.test.ts",
    "packages/engine/src/workflow-attention.ts",
    "packages/engine/src/workflow-machine-readiness.test.ts",
    "packages/engine/src/workflow-machine-readiness.ts",
    "packages/engine/src/workflow-notification.ts",
    "packages/engine/src/workflow-options.ts",
    "packages/engine/src/workflow-run-admission.ts",
    "packages/engine/src/workflow-run-admissions-fixtures.ts",
    "packages/engine/src/workflow-run-attempts.ts",
    "packages/engine/src/workflow-run-checkout.test.ts",
    "packages/engine/src/workflow-run-coding-template.test.ts",
    "packages/engine/src/workflow-run-documents-fixtures.ts",
    "packages/engine/src/workflow-run-fan-out.test.ts",
    "packages/engine/src/workflow-run-fixtures.ts",
    "packages/engine/src/workflow-run-pending-plan.ts",
    "packages/engine/src/workflow-run-retry.test.ts",
    "packages/engine/src/workflow-run-run-plan.test.ts",
    "packages/engine/src/workflow-run-settlement.test.ts",
    "packages/engine/src/workflow-run-touchpoints.ts",
    "packages/engine/src/workflow-run.ts",
    "packages/engine/src/workflow.test.ts",
    "packages/engine/src/workspace-registry.test.ts",
    "packages/engine/src/worktree-error.ts",
    "packages/engine/src/worktree-fixtures.ts",
    "packages/engine/src/worktree-fs.ts",
    "packages/engine/src/worktree-maintenance.ts",
    "packages/engine/src/worktree.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
