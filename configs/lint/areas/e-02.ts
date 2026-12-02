import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/cli/src/ledger.test.ts",
    "apps/cli/src/ledger.ts",
    "apps/cli/src/login-commands.ts",
    "apps/cli/src/login.test.ts",
    "apps/cli/src/login.ts",
    "apps/cli/src/performance-health.test.ts",
    "apps/cli/src/performance-health.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
