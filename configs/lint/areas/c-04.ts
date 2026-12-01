import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/routes/settings/providers.tsx",
    "apps/desktop/src/renderer/src/routes/settings/scheduling.tsx",
    "apps/desktop/src/renderer/src/testing/working-copies.ts",
    "apps/desktop/src/renderer/src/testing/working-copy-daemon.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
