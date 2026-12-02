import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/session-store.test.ts",
    "packages/engine/src/slack-source.test.ts",
    "packages/engine/src/slack-source.ts",
    "packages/engine/src/slack-write.test.ts",
    "packages/engine/src/sqlite-schema.ts",
    "packages/engine/src/tracker-trigger-source.test.ts",
    "packages/engine/src/tracker-trigger-source.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
