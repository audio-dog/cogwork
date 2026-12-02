import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/connection.ts",
    "packages/engine/src/context-assembler.test.ts",
    "packages/engine/src/context-assembler.ts",
    "packages/engine/src/control-store.test.ts",
    "packages/engine/src/control-store.ts",
    "packages/engine/src/cooldown.ts",
    "packages/engine/src/coordination-control-store.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
