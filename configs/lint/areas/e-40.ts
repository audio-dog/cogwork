import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/tools/file-diff-feed-content.test.ts",
    "packages/engine/src/tools/file-diff-feed-delivery.test.ts",
    "packages/engine/src/tools/file-diff-feed-fallback.test.ts",
    "packages/engine/src/tools/file-diff-feed-lifecycle.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
