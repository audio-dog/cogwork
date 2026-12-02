import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/provider-runner.test.ts",
    "packages/engine/src/provider-runner.ts",
    "packages/engine/src/provider-trigger-source.ts",
    "packages/engine/src/providers.test.ts",
    "packages/engine/src/pull-request-tool.test.ts",
    "packages/engine/src/read-model.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
