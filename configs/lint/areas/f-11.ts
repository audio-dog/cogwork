import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/workflow-daemon-provider.test.tsx",
    "apps/desktop/src/renderer/src/features/workflow-defaults.ts",
    "apps/desktop/src/renderer/src/features/workflow-edits.test.ts",
    "apps/desktop/src/renderer/src/features/workflow-edits.ts",
    "apps/desktop/src/renderer/src/features/workflow-import-review.test.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
