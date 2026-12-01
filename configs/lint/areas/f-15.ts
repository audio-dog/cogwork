import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/workflow-session.tsx",
    "apps/desktop/src/renderer/src/features/workflow-transfer.test.ts",
    "apps/desktop/src/renderer/src/features/workflow-transfer.ts",
    "apps/desktop/src/renderer/src/features/working-copy-provider.tsx",
    "apps/desktop/src/renderer/src/features/working-copy.test.ts",
    "apps/desktop/src/renderer/src/features/working-copy.ts",
    "apps/desktop/src/renderer/src/features/workspace-record.test.ts",
    "apps/desktop/src/renderer/src/features/workspace-record.ts",
    "apps/desktop/src/renderer/src/store/right-panel.test.ts",
    "apps/desktop/src/renderer/src/testing/working-copies.ts",
    "apps/desktop/src/renderer/src/testing/working-copy-daemon.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
