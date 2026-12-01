import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/contracts/src/settings.ts",
    "packages/contracts/src/workflow.test.ts",
    "packages/contracts/src/workflow.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
