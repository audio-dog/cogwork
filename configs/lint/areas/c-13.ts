import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/main/daemon-bridge.ts",
    "apps/desktop/src/main/desktop-environment.test.ts",
    "apps/desktop/src/main/desktop-notifications.ts",
    "apps/desktop/src/main/engine-supervisor-fixtures.ts",
    "apps/desktop/src/main/engine-supervisor-output.test.ts",
    "apps/desktop/src/main/engine-supervisor-output.ts",
    "apps/desktop/src/main/engine-supervisor-profile.test.ts",
    "apps/desktop/src/main/engine-supervisor-profile.ts",
    "apps/desktop/src/main/engine-supervisor-restart.test.ts",
    "apps/desktop/src/main/engine-supervisor-start.test.ts",
    "apps/desktop/src/main/engine-supervisor-stop.test.ts",
    "apps/desktop/src/main/engine-supervisor.ts",
    "apps/desktop/src/main/ipc.test.ts",
    "apps/desktop/src/main/ipc.ts",
    "packages/cursor-acp/src/harness.test.ts",
    "packages/cursor-acp/src/model.test.ts",
    "packages/engine/src/github/adapter.ts",
    "packages/engine/src/github/cli-credential.test.ts",
    "packages/engine/src/github/cli-credential.ts",
    "packages/engine/src/github/provider.ts",
    "packages/engine/src/github/pull-request-trigger-source.ts",
    "packages/engine/src/github/trigger-source-comments.test.ts",
    "packages/engine/src/github/trigger-source-fixtures.ts",
    "packages/engine/src/github/trigger-source-issue-labels.test.ts",
    "packages/engine/src/github/trigger-source-polling.test.ts",
    "packages/engine/src/github/trigger-source-pull-request-conditions.test.ts",
    "packages/engine/src/github/trigger-source-pull-requests.test.ts",
    "packages/engine/src/linear/adapter.ts",
    "packages/engine/src/linear/trigger-source.test.ts",
    "packages/process-diagnostics/src/process-profiler.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
