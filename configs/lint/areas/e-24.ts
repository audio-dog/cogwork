import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/event-publisher.ts",
    "packages/engine/src/external-harness-runtime.test.ts",
    "packages/engine/src/external-harness-runtime.ts",
    "packages/engine/src/git.test.ts",
    "packages/engine/src/granola-source.test.ts",
    "packages/engine/src/granola-source.ts",
    "packages/engine/src/harness-readiness.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
