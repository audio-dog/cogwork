import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/cli/src/cli.test.ts",
    "apps/cli/src/commands.test.ts",
    "apps/cli/src/commands.ts",
    "apps/cli/src/connection-commands.test.ts",
    "apps/cli/src/connection-commands.ts",
    "apps/cli/src/credentials-connection.test.ts",
    "apps/cli/src/credentials-fixtures.ts",
    "apps/cli/src/credentials.test.ts",
    "apps/cli/src/credentials.ts",
    "apps/cli/src/granola-login.ts",
    "apps/cli/src/hand-back-command.test.ts",
    "apps/cli/src/harness-commands.ts",
    "apps/cli/src/login-commands.ts",
    "apps/cli/src/login.test.ts",
    "apps/cli/src/platform.test.ts",
    "apps/cli/src/platform.ts",
    "apps/cli/src/plugin-commands.ts",
    "apps/cli/src/replay-commands.ts",
    "apps/cli/src/rpc.test.ts",
    "apps/cli/src/rpc.ts",
    "apps/cli/src/slack-login.test.ts",
    "apps/cli/src/telemetry-store.ts",
    "apps/cli/src/telemetry.test.ts",
    "apps/cli/src/watch.test.ts",
    "apps/cli/src/workflow-commands.ts",
    "apps/cli/src/workspace-commands.test.ts",
    "apps/cli/src/workspace-commands.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
