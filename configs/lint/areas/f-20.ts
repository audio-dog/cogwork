import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/engine/src/trigger-observation.test.ts",
    "packages/engine/src/trigger-observation.ts",
    "packages/engine/src/trigger-source.ts",
    "packages/engine/src/watch-activity.test.ts",
    "packages/engine/src/workflow-action-entry.ts",
    "packages/engine/src/workflow-action-plan-store.ts",
    "packages/engine/src/workflow-action-plan.ts",
    "packages/engine/src/workflow-actions-cogwork.ts",
    "packages/engine/src/workflow-actions-issue.test.ts",
    "packages/engine/src/workflow-actions-issue.ts",
    "packages/engine/src/workflow-actions-slack.test.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
