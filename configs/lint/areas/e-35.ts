import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/github/adapter.ts",
    "packages/engine/src/github/cli-credential.test.ts",
    "packages/engine/src/github/cli-credential.ts",
    "packages/engine/src/github/client.test.ts",
    "packages/engine/src/github/client.ts",
    "packages/engine/src/github/feedback.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
