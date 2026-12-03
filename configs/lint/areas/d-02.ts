import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/main/desktop-notifications.ts",
    "apps/desktop/src/main/engine-supervisor.ts",
    "apps/desktop/src/main/index.ts",
    "apps/desktop/src/main/ipc.test.ts",
    "apps/desktop/src/main/ipc.ts",
    "apps/desktop/src/main/logger.ts",
    "apps/desktop/src/main/quit.test.ts",
    "apps/desktop/src/main/quit.ts",
    "apps/desktop/src/main/window-preferences.ts",
    "apps/desktop/src/main/window.test.ts",
    "apps/desktop/src/main/window.ts",
    "packages/engine/src/daemon-composition-coding-template.test.ts",
    "packages/engine/src/daemon-composition-crash-recovery.test.ts",
    "packages/engine/src/daemon-composition-fixtures.ts",
    "packages/engine/src/daemon-composition-slack-review-fixtures.ts",
    "packages/engine/src/daemon-composition-slack-review.test.ts",
    "packages/engine/src/daemon-composition-watch-events.test.ts",
    "packages/engine/src/daemon-composition-worktree-maintenance.test.ts",
    "packages/engine/src/daemon-engine.ts",
    "packages/engine/src/daemon-handlers.ts",
    "packages/engine/src/daemon-watch.ts",
    "packages/engine/src/event-publisher.ts",
    "packages/engine/src/external-harness-runtime-events.ts",
    "packages/engine/src/external-harness-runtime-fixtures.ts",
    "packages/engine/src/external-harness-runtime-launch.test.ts",
    "packages/engine/src/external-harness-runtime-local-process.test.ts",
    "packages/engine/src/external-harness-runtime-local-process.ts",
    "packages/engine/src/external-harness-runtime-mcp.test.ts",
    "packages/engine/src/external-harness-runtime-workspace.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
