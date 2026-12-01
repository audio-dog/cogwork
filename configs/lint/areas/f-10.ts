import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/attention-session.test.tsx",
    "apps/desktop/src/renderer/src/features/attention-session.tsx",
    "apps/desktop/src/renderer/src/features/attention.test.ts",
    "apps/desktop/src/renderer/src/features/configuration-picture.test.ts",
    "apps/desktop/src/renderer/src/features/connection-form.ts",
    "apps/desktop/src/renderer/src/features/connections-view.test.ts",
    "apps/desktop/src/renderer/src/features/desktop-notifications.test.ts",
    "apps/desktop/src/renderer/src/features/feed.test.ts",
    "apps/desktop/src/renderer/src/features/format.ts",
    "apps/desktop/src/renderer/src/features/harness-alerts.test.ts",
    "apps/desktop/src/renderer/src/features/harness-alerts.ts",
    "apps/desktop/src/renderer/src/features/harnesses-view.test.ts",
    "apps/desktop/src/renderer/src/features/item-tab.test.ts",
    "apps/desktop/src/renderer/src/features/plugin-configuration.test.ts",
    "apps/desktop/src/renderer/src/features/plugin-configuration.ts",
    "apps/desktop/src/renderer/src/features/report-error.ts",
    "apps/desktop/src/renderer/src/features/run-activity.test.ts",
    "apps/desktop/src/renderer/src/features/run-activity.ts",
    "apps/desktop/src/renderer/src/features/run-transcript.test.ts",
    "apps/desktop/src/renderer/src/features/run-transcript.ts",
    "apps/desktop/src/renderer/src/features/use-now.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
