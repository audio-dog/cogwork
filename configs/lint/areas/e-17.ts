import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/contracts/src/ag-ui.test.ts",
    "packages/contracts/src/ag-ui.ts",
    "packages/contracts/src/board.test.ts",
    "packages/contracts/src/connection.test.ts",
    "packages/contracts/src/coordination.ts",
    "packages/contracts/src/harness.ts",
    "packages/contracts/src/settings.test.ts",
    "packages/contracts/src/workflow.test.ts",
    "packages/contracts/src/workflow.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
