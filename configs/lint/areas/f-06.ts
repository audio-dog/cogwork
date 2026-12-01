import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/main/socket-fixtures.ts",
    "apps/desktop/src/main/socket-probe.test.ts",
    "apps/desktop/src/main/wait-for-socket.test.ts",
    "apps/desktop/src/main/wait-for-socket.ts",
    "apps/desktop/src/main/window-preferences.test.ts",
    "apps/desktop/src/main/window-preferences.ts",
    "apps/desktop/src/main/window.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
