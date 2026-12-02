import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/coordination-control-store.ts",
    "packages/engine/src/coordination-fold.test.ts",
    "packages/engine/src/coordination.ts",
    "packages/engine/src/credential-store.ts",
    "packages/engine/src/daemon.ts",
    "packages/engine/src/event-publisher.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
