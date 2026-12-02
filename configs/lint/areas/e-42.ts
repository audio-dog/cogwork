import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/tools/file-diff-feed.ts",
    "packages/engine/src/tools/file-diff-fixtures.ts",
    "packages/engine/src/tools/owned-tools.test.ts",
    "packages/engine/src/tools/owned-tools.ts",
    "packages/engine/src/tools/sandbox.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
