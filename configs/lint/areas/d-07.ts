import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/github/client.test.ts",
    "packages/engine/src/github/client.ts",
    "packages/engine/src/github/performance-issue-filer.test.ts",
    "packages/engine/src/github/performance-issue-filer.ts",
    "packages/engine/src/github/pull-request-trigger-source.ts",
    "packages/engine/src/github/source-control-target.ts",
    "packages/engine/src/github/trigger-source-comments.test.ts",
    "packages/engine/src/github/trigger-source-fixtures.ts",
    "packages/engine/src/github/trigger-source-issue-labels.test.ts",
    "packages/engine/src/github/trigger-source-polling.test.ts",
    "packages/engine/src/github/trigger-source-pull-request-conditions.test.ts",
    "packages/engine/src/github/trigger-source-pull-requests.test.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
