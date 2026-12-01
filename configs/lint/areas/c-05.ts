import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/contracts/src/board.test.ts",
    "packages/contracts/src/connection.test.ts",
    "packages/contracts/src/coordination.test.ts",
    "packages/contracts/src/coordination.ts",
    "packages/contracts/src/daemon.test.ts",
    "packages/contracts/src/harness.test.ts",
    "packages/contracts/src/plugin.test.ts",
    "packages/contracts/src/principal.ts",
    "packages/contracts/src/rpc.test.ts",
    "packages/contracts/src/settings.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
