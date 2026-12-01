import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/engine/src/run-plan-resolution.test.ts",
    "packages/engine/src/run-plan-resolution.ts",
    "packages/engine/src/run-plan-skill-source.ts",
    "packages/engine/src/run-plan.test.ts",
    "packages/engine/src/run-plan.ts",
    "packages/engine/src/run-preparation.test.ts",
    "packages/engine/src/run-preparation.ts",
    "packages/engine/src/run-recorder.test.ts",
    "packages/engine/src/run-recorder.ts",
    "packages/engine/src/scheduler.ts",
    "packages/engine/src/session-choice.test.ts",
    "packages/engine/src/session-store.test.ts",
    "packages/engine/src/slack-client-fixtures.ts",
    "packages/engine/src/slack-client.test.ts",
    "packages/engine/src/slack-client.ts",
    "packages/engine/src/slack-source-ambient.test.ts",
    "packages/engine/src/slack-source-fixtures.ts",
    "packages/engine/src/slack-source.test.ts",
    "packages/engine/src/slack-source.ts",
    "packages/engine/src/slack-write.test.ts",
    "packages/engine/src/slack-work-context.ts",
    "packages/engine/src/slack-write.ts",
    "packages/engine/src/sqlite-schema.ts",
    "packages/engine/src/subagent-file.ts",
    "packages/engine/src/tracker-trigger-source.test.ts",
    "packages/engine/src/tracker-trigger-source.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
