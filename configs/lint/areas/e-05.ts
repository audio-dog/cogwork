import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/cli/src/process-profile-ipc.ts",
    "apps/cli/src/replay-commands.ts",
    "apps/cli/src/rpc.test.ts",
    "apps/cli/src/rpc.ts",
    "apps/cli/src/slack-login.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
