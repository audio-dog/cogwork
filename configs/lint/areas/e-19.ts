import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/authoring-tree.ts",
    "packages/engine/src/ci.ts",
    "packages/engine/src/clock-source.test.ts",
    "packages/engine/src/clock-source.ts",
    "packages/engine/src/commands.ts",
    "packages/engine/src/connection-verify.test.ts",
    "packages/engine/src/connection-verify.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
