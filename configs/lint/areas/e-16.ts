import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/codex-cli/src/harness-configuration.test.ts",
    "packages/codex-cli/src/harness-execution.test.ts",
    "packages/codex-cli/src/harness-failures.test.ts",
    "packages/codex-cli/src/harness-fixtures.ts",
    "packages/codex-cli/src/harness.ts",
    "packages/codex-cli/src/model.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
