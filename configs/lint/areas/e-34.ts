import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/worktree-ensure.test.ts",
    "packages/engine/src/worktree-fixtures.ts",
    "packages/engine/src/worktree-maintenance.ts",
    "packages/engine/src/worktree-naming.ts",
    "packages/engine/src/worktree-pull-request.test.ts",
    "packages/engine/src/worktree.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
