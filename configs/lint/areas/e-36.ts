import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/github/host.test.ts",
    "packages/engine/src/github/host.ts",
    "packages/engine/src/github/markers.ts",
    "packages/engine/src/github/performance-issue-filer.test.ts",
    "packages/engine/src/github/performance-issue-filer.ts",
    "packages/engine/src/github/provider.test.ts",
    "packages/engine/src/github/provider.ts",
    "packages/engine/src/github/pull-request-trigger-source.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
