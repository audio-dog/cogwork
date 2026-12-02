import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/main/daemon-bridge.test.ts",
    "apps/desktop/src/main/daemon-bridge.ts",
    "apps/desktop/src/main/desktop-environment.test.ts",
    "apps/desktop/src/main/desktop-environment.ts",
    "apps/desktop/src/main/desktop-notifications.ts",
    "apps/desktop/src/main/engine-supervisor-fixtures.ts",
    "apps/desktop/src/main/engine-supervisor-output.test.ts",
    "apps/desktop/src/main/engine-supervisor-profile.test.ts",
    "apps/desktop/src/main/engine-supervisor-restart.test.ts",
    "apps/desktop/src/main/engine-supervisor-start.test.ts",
    "apps/desktop/src/main/engine-supervisor-stop.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
