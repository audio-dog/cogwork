import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/daemon/protocol.test.ts",
    "apps/desktop/src/renderer/src/daemon/protocol.ts",
    "apps/desktop/src/renderer/src/daemon/working-copy-daemon.test.ts",
    "apps/desktop/src/renderer/src/daemon/working-copy-daemon.ts",
    "apps/desktop/src/renderer/src/features/activity-session.test.ts",
    "apps/desktop/src/renderer/src/features/activity-session.tsx",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
