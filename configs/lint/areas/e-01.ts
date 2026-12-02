import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/cli/src/commands.test.ts",
    "apps/cli/src/commands.ts",
    "apps/cli/src/connection-commands.ts",
    "apps/cli/src/credentials.test.ts",
    "apps/cli/src/credentials.ts",
    "apps/cli/src/granola-login.test.ts",
    "apps/cli/src/granola-login.ts",
    "apps/cli/src/hand-back-command.test.ts",
    "apps/cli/src/harness-commands.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
