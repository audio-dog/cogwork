import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/run-transcript.test.ts",
    "apps/desktop/src/renderer/src/features/run-transcript.ts",
    "apps/desktop/src/renderer/src/features/safe-href.ts",
    "apps/desktop/src/renderer/src/features/use-engine-status.ts",
    "apps/desktop/src/renderer/src/features/use-window-preferences.ts",
    "apps/desktop/src/renderer/src/features/workflow-daemon-provider.test.tsx",
    "apps/desktop/src/renderer/src/features/workflow-edits.test.ts",
    "apps/desktop/src/renderer/src/features/workflow-import-review.test.ts",
    "apps/desktop/src/renderer/src/features/workflow-session.test.tsx",
    "apps/desktop/src/renderer/src/features/workflow-session.tsx",
    "apps/desktop/src/renderer/src/features/workflow-transfer.test.ts",
    "apps/desktop/src/renderer/src/features/working-copy-provider.tsx",
    "apps/desktop/src/renderer/src/features/working-copy.test.ts",
    "apps/desktop/src/renderer/src/features/working-copy.ts",
    "apps/desktop/src/renderer/src/features/workspace-record.test.ts",
    "apps/desktop/src/renderer/src/features/workspace-record.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
