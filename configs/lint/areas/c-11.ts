import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/workflow.ts",
    "packages/engine/src/workspace-registry.test.ts",
    "packages/engine/src/worktree-ensure-reuse.test.ts",
    "packages/engine/src/worktree-ensure.test.ts",
    "packages/engine/src/worktree-pull-request.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
