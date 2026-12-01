import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/components/configuration-provider.test.ts",
    "apps/desktop/src/renderer/src/components/configuration-provider.tsx",
    "apps/desktop/src/renderer/src/components/connections-surface.test.tsx",
    "apps/desktop/src/renderer/src/components/connections-surface.tsx",
    "apps/desktop/src/renderer/src/components/contribution.tsx",
    "apps/desktop/src/renderer/src/components/customize-place-menu.tsx",
    "apps/desktop/src/renderer/src/components/harness-alerts.tsx",
    "apps/desktop/src/renderer/src/components/item-tab.tsx",
    "apps/desktop/src/renderer/src/components/operation-outcomes.tsx",
    "apps/desktop/src/renderer/src/components/run-transcript.tsx",
    "apps/desktop/src/renderer/src/components/workflow-catalog-menu.tsx",
    "apps/desktop/src/renderer/src/components/workflow-editor.tsx",
    "apps/desktop/src/renderer/src/components/workflows-list.tsx",
    "apps/desktop/src/renderer/src/components/workspace-operation-settings.tsx",
    "apps/desktop/src/renderer/src/components/workspace-setting-rows.tsx",
    "apps/desktop/src/renderer/src/components/workspace-settings.tsx",
    "apps/desktop/src/renderer/src/components/workspaces-provider.tsx",
    "apps/desktop/src/renderer/src/daemon/protocol.test.ts",
    "apps/desktop/src/renderer/src/daemon/protocol.ts",
    "apps/desktop/src/renderer/src/daemon/working-copy-daemon.test.ts",
    "apps/desktop/src/renderer/src/features/activity-session.test.ts",
    "apps/desktop/src/renderer/src/features/activity-session.tsx",
    "apps/desktop/src/renderer/src/features/attention-session.test.tsx",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
