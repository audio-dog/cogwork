import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/main/daemon-bridge.test.ts",
    "apps/desktop/src/main/daemon-paths.ts",
    "apps/desktop/src/main/desktop-environment.ts",
    "apps/desktop/src/main/desktop-notifications.test.ts",
    "apps/desktop/src/main/desktop-notifications.ts",
    "apps/desktop/src/main/engine-command.test.ts",
    "apps/desktop/src/main/engine-command.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
