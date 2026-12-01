import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/daemon.ts",
    "packages/engine/src/event-publisher.ts",
    "packages/engine/src/granola-source.test.ts",
    "packages/engine/src/granola-source.ts",
    "packages/engine/src/harness-readiness.ts",
    "packages/engine/src/issue-tracker-router.ts",
    "packages/engine/src/issue-workflow-catalog.ts",
    "packages/engine/src/json-event-stream.ts",
    "packages/engine/src/park-notice.test.ts",
    "packages/engine/src/park-notice.ts",
    "packages/engine/src/plugin.test.ts",
    "packages/engine/src/plugin.ts",
    "packages/engine/src/provider-runner.ts",
    "packages/engine/src/registry.ts",
    "packages/engine/src/run-control.test.ts",
    "packages/engine/src/run-ledger.test.ts",
    "packages/engine/src/run-plan-resolution.test.ts",
    "packages/engine/src/run-plan.test.ts",
    "packages/engine/src/run-preparation.test.ts",
    "packages/engine/src/run-preparation.ts",
    "packages/engine/src/scripted-source.ts",
    "packages/engine/src/session-store.test.ts",
    "packages/engine/src/slack-source.test.ts",
    "packages/engine/src/slack-source.ts",
    "packages/engine/src/slack-write.test.ts",
    "packages/engine/src/sqlite-schema.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
