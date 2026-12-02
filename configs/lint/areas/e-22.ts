import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/connection.ts",
    "packages/engine/src/context-assembler-fixtures.ts",
    "packages/engine/src/context-assembler-layers.test.ts",
    "packages/engine/src/context-assembler-operating-instructions.test.ts",
    "packages/engine/src/context-assembler-repo-dirs.test.ts",
    "packages/engine/src/context-assembler-unsafe-names.test.ts",
    "packages/engine/src/context-assembler.ts",
    "packages/engine/src/control-store-boot.ts",
    "packages/engine/src/control-store-convergence.test.ts",
    "packages/engine/src/control-store-creation.test.ts",
    "packages/engine/src/control-store-fail-closed.test.ts",
    "packages/engine/src/control-store-fixtures.ts",
    "packages/engine/src/control-store-locking.test.ts",
    "packages/engine/src/control-store-records.test.ts",
    "packages/engine/src/control-store-rename-shaped.test.ts",
    "packages/engine/src/control-store-rows.ts",
    "packages/engine/src/control-store-run-pruning.test.ts",
    "packages/engine/src/control-store.ts",
    "packages/engine/src/cooldown.ts",
    "packages/engine/src/coordination-control-store.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
