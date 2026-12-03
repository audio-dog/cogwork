import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/trigger-observation-admission.ts",
    "packages/engine/src/trigger-observation-admit.ts",
    "packages/engine/src/trigger-observation-assignees.ts",
    "packages/engine/src/trigger-observation-condition-state.ts",
    "packages/engine/src/trigger-observation-eligibility.ts",
    "packages/engine/src/trigger-observation-source-fibers.ts",
    "packages/engine/src/trigger-observation-store.ts",
    "packages/engine/src/trigger-observation-subscriptions.ts",
    "packages/engine/src/trigger-observation-sweep.ts",
    "packages/engine/src/workflow-action-plan-fixtures.ts",
    "packages/engine/src/workflow-action-plan-parking.test.ts",
    "packages/engine/src/workflow-action-plan-pull-requests.test.ts",
    "packages/engine/src/workflow-action-plan-slack.test.ts",
    "packages/engine/src/workflow-action-plan-store.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
