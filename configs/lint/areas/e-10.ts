import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/main/ipc.ts",
    "apps/desktop/src/main/process-health.ts",
    "apps/desktop/src/main/quit.test.ts",
    "apps/desktop/src/main/quit.ts",
    "apps/desktop/src/main/socket-probe.test.ts",
    "apps/desktop/src/main/socket-probe.ts",
    "apps/desktop/src/main/wait-for-socket.test.ts",
    "apps/desktop/src/main/window-preferences.ts",
    "apps/desktop/src/main/window.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
