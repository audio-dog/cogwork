import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/engine/src/tools/errors.ts",
    "packages/engine/src/tools/file-diff-feed-content.test.ts",
    "packages/engine/src/tools/file-diff-feed-delivery.test.ts",
    "packages/engine/src/tools/file-diff-feed-fallback.test.ts",
    "packages/engine/src/tools/file-diff-feed-polling.test.ts",
    "packages/engine/src/tools/file-diff-feed.ts",
    "packages/engine/src/tools/file-diff-fixtures.ts",
    "packages/engine/src/tools/owned-tools-search.ts",
    "packages/engine/src/tools/owned-tools.test.ts",
    "packages/engine/src/tools/owned-tools.ts",
    "packages/process-diagnostics/src/process-profiler.ts",
    "packages/ui/src/components/sidebar.tsx",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
