import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/workspace-registration.ts",
    "apps/desktop/src/renderer/src/routes/_app/attention.tsx",
    "apps/desktop/src/renderer/src/routes/settings/providers.tsx",
    "apps/desktop/src/renderer/src/store/right-panel.test.ts",
    "apps/desktop/src/renderer/src/store/right-panel.ts",
    "apps/desktop/src/renderer/src/testing/working-copy-daemon.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
