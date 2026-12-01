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
    "packages/engine/src/github/trigger-source.test.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
