import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/components/attention-rail.test.tsx",
    "apps/desktop/src/renderer/src/components/open-item-field.test.tsx",
    "apps/desktop/src/renderer/src/components/operation-outcomes-actions.tsx",
    "apps/desktop/src/renderer/src/components/operation-outcomes-context.tsx",
    "apps/desktop/src/renderer/src/components/providers-settings-provider.tsx",
    "apps/desktop/src/renderer/src/components/run-transcript.tsx",
    "apps/desktop/src/renderer/src/components/start-over-dialog.tsx",
    "apps/desktop/src/renderer/src/components/workflow-editor-operations.tsx",
    "apps/desktop/src/renderer/src/components/workspace-setting-tracker-choices.tsx",
    "apps/desktop/src/renderer/src/features/use-engine-status.ts",
    "apps/desktop/src/renderer/src/features/workflow-session-fixtures.tsx",
    "apps/desktop/src/renderer/src/features/workflow-session-list.test.tsx",
    "apps/desktop/src/renderer/src/features/workflow-session-options.test.tsx",
    "apps/desktop/src/renderer/src/features/working-copy.ts",
    "apps/desktop/src/renderer/src/testing/settle.ts",
    "packages/engine/src/linear/account.ts",
    "packages/engine/src/linear/client-credentials.test.ts",
    "packages/engine/src/linear/client.ts",
    "packages/engine/src/linear/host.ts",
    "packages/engine/src/linear/oauth.test.ts",
    "packages/engine/src/linear/oauth.ts",
    "packages/engine/src/linear/trigger-source.test.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
