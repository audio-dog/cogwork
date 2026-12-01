import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/components/activity-transcript.tsx",
    "apps/desktop/src/renderer/src/components/attention-board-parked.tsx",
    "apps/desktop/src/renderer/src/components/buffered-field.tsx",
    "apps/desktop/src/renderer/src/components/connection-establishment-form.tsx",
    "apps/desktop/src/renderer/src/components/connections-surface.tsx",
    "apps/desktop/src/renderer/src/components/operation-outcomes.tsx",
    "apps/desktop/src/renderer/src/components/provider-picker.test.tsx",
    "apps/desktop/src/renderer/src/components/register-workspace-dialog.tsx",
    "apps/desktop/src/renderer/src/components/settings-sidebar.tsx",
    "apps/desktop/src/renderer/src/components/traits-menu.test.tsx",
    "apps/desktop/src/renderer/src/components/workflow-editor.tsx",
    "apps/desktop/src/renderer/src/components/workflows-list.tsx",
    "apps/desktop/src/renderer/src/components/workspace-setting-rows-render.test.tsx",
    "apps/desktop/src/renderer/src/daemon/atoms.test.ts",
    "apps/desktop/src/renderer/src/daemon/process-health.test.ts",
    "apps/desktop/src/renderer/src/daemon/process-health.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
