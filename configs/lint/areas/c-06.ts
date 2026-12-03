import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/contracts/src/settings.ts",
    "packages/contracts/src/workflow.test.ts",
    "packages/contracts/src/workflow.ts",
    "packages/engine/src/stack-selection.test.ts",
    "packages/engine/src/stack-selection.ts",
    "packages/engine/src/tracker-trigger-source-reuse.test.ts",
    "packages/engine/src/tracker-trigger-source.ts",
    "packages/engine/src/trigger-observation-admission.ts",
    "packages/engine/src/trigger-observation-assignees.test.ts",
    "packages/engine/src/trigger-observation-decide.test.ts",
    "packages/engine/src/trigger-observation-eligible-filters.test.ts",
    "packages/engine/src/trigger-observation-eligible.test.ts",
    "packages/engine/src/trigger-observation-fixtures.ts",
    "packages/engine/src/trigger-observation-recheck.test.ts",
    "packages/engine/src/trigger-observation-sources.test.ts",
    "packages/engine/src/trigger-observation-store.ts",
    "packages/engine/src/trigger-observation-subscriptions.test.ts",
    "packages/engine/src/trigger-observation-subscriptions.ts",
    "packages/engine/src/trigger-observation-sweep.test.ts",
    "packages/engine/src/trigger-observation-sweep.ts",
    "packages/engine/src/trigger-source.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
