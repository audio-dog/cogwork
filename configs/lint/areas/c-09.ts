import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/tracker-trigger-source.test.ts",
    "packages/engine/src/tracker-trigger-source.ts",
    "packages/engine/src/trigger-observation.test.ts",
    "packages/engine/src/trigger-observation.ts",
    "packages/engine/src/trigger-source.ts",
    "packages/engine/src/workflow-action-plan-parking.test.ts",
    "packages/engine/src/workflow-action-plan-pull-requests.test.ts",
    "packages/engine/src/workflow-action-plan-slack.test.ts",
    "packages/engine/src/workflow-action-plan.ts",
    "packages/engine/src/workflow-actions-cogwork.ts",
    "packages/engine/src/workflow-actions-issue.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
