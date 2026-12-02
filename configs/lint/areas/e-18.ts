import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/cursor-acp/scripts/sync-models.ts",
    "packages/cursor-acp/src/estimate-accuracy.test.ts",
    "packages/cursor-acp/src/harness.test.ts",
    "packages/cursor-acp/src/harness.ts",
    "packages/cursor-acp/src/model.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
