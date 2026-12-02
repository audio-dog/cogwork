import type { OxlintOverride } from "oxlint";

export default {
  files: [
    "apps/desktop/src/renderer/src/components/register-workspace-dialog.tsx",
    "apps/desktop/src/renderer/src/components/settings-sidebar.tsx",
    "apps/desktop/src/renderer/src/components/workflow-catalog-menu.tsx",
    "apps/desktop/src/renderer/src/components/workflow-editor.tsx",
    "apps/desktop/src/renderer/src/components/workflow-problems.tsx",
    "apps/desktop/src/renderer/src/components/workflows-list.tsx",
    "apps/desktop/src/renderer/src/components/workspace-settings.tsx",
    "apps/desktop/src/renderer/src/components/workspaces-provider.tsx",
    "apps/desktop/src/renderer/src/features/activity-session.tsx",
    "apps/desktop/src/renderer/src/features/attention-session.test.tsx",
    "apps/desktop/src/renderer/src/features/attention-session.tsx",
    "apps/desktop/src/renderer/src/features/desktop-notifications.tsx",
    "apps/desktop/src/renderer/src/features/run-activity.ts",
    "apps/desktop/src/renderer/src/features/use-engine-status.ts",
  ],
  rules: {
    "effect/no-react-state": "error",
  },
} satisfies OxlintOverride;
