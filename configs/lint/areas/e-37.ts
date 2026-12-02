import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/github/trigger-source-comments.test.ts",
    "packages/engine/src/github/trigger-source-issue-labels.test.ts",
    "packages/engine/src/github/trigger-source-polling.test.ts",
    "packages/engine/src/github/trigger-source-pull-request-conditions.test.ts",
    "packages/engine/src/github/trigger-source-pull-requests.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
