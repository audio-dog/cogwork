import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/store/right-panel.ts",
    "apps/desktop/src/renderer/src/testing/configuration.tsx",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
