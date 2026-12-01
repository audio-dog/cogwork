import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/tools/file-diff-feed-content.test.ts",
    "packages/engine/src/tools/file-diff-feed-delivery.test.ts",
    "packages/engine/src/tools/file-diff-feed-fallback.test.ts",
    "packages/engine/src/tools/file-diff-feed-lifecycle.test.ts",
    "packages/engine/src/tools/file-diff-feed.ts",
    "packages/engine/src/tools/file-diff-fixtures.ts",
    "packages/engine/src/tools/owned-tools.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
