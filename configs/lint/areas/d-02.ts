import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/main/desktop-notifications.ts",
    "apps/desktop/src/main/engine-supervisor.ts",
    "apps/desktop/src/main/index.ts",
    "apps/desktop/src/main/ipc.test.ts",
    "apps/desktop/src/main/ipc.ts",
    "apps/desktop/src/main/logger.ts",
    "apps/desktop/src/main/quit.test.ts",
    "apps/desktop/src/main/quit.ts",
    "apps/desktop/src/main/window-preferences.ts",
    "apps/desktop/src/main/window.test.ts",
    "apps/desktop/src/main/window.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
