import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/cli/src/commands.ts",
    "apps/cli/src/credentials.ts",
    "apps/cli/src/granola-login.test.ts",
    "apps/cli/src/granola-login.ts",
    "apps/cli/src/hand-back-command.ts",
    "apps/cli/src/ledger.test.ts",
    "apps/cli/src/ledger.ts",
    "apps/cli/src/login.test.ts",
    "apps/cli/src/performance-health.ts",
    "apps/cli/src/platform.test.ts",
    "apps/cli/src/platform.ts",
    "apps/cli/src/process-profile-ipc.ts",
    "apps/cli/src/rpc.test.ts",
    "apps/cli/src/rpc.ts",
    "apps/cli/src/slack-login.test.ts",
    "apps/cli/src/slack-login.ts",
    "apps/cli/src/telemetry-store.ts",
    "apps/cli/src/watch.test.ts",
    "apps/cli/src/watch.ts",
    "apps/cli/src/workflow-commands.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
