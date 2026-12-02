import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/main/engine-supervisor.ts",
    "apps/desktop/src/main/index.ts",
    "apps/desktop/src/main/ipc.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
