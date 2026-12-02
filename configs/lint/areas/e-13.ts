import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/features/attention-session.test.tsx",
    "apps/desktop/src/renderer/src/features/attention-session.tsx",
    "apps/desktop/src/renderer/src/features/attention.test.ts",
    "apps/desktop/src/renderer/src/features/configuration-picture.test.ts",
    "apps/desktop/src/renderer/src/features/configuration-picture.ts",
    "apps/desktop/src/renderer/src/features/connection-form.test.ts",
    "apps/desktop/src/renderer/src/features/connection-form.ts",
    "apps/desktop/src/renderer/src/features/customize-places.ts",
    "apps/desktop/src/renderer/src/features/daemon-failure.test.ts",
    "apps/desktop/src/renderer/src/features/desktop-notifications.test.ts",
    "apps/desktop/src/renderer/src/features/desktop-notifications.tsx",
    "apps/desktop/src/renderer/src/features/feed.test.ts",
    "apps/desktop/src/renderer/src/features/harness-alerts.test.ts",
    "apps/desktop/src/renderer/src/features/harness-alerts.ts",
    "apps/desktop/src/renderer/src/features/harnesses-view.test.ts",
    "apps/desktop/src/renderer/src/features/item-tab.test.ts",
    "apps/desktop/src/renderer/src/features/operation-settings.ts",
    "apps/desktop/src/renderer/src/features/plugin-configuration.test.ts",
    "apps/desktop/src/renderer/src/features/plugin-configuration.ts",
    "apps/desktop/src/renderer/src/features/plugins-view.test.ts",
    "apps/desktop/src/renderer/src/features/run-activity.test.ts",
    "apps/desktop/src/renderer/src/features/run-activity.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
