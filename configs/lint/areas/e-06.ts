import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/cli/src/slack-login.ts",
    "apps/cli/src/stop-signal.test.ts",
    "apps/cli/src/stop-signal.ts",
    "apps/cli/src/telemetry-store.ts",
    "apps/cli/src/telemetry.test.ts",
    "apps/cli/src/watch.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
