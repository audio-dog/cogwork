import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/clock-source.ts",
    "packages/engine/src/commands.ts",
    "packages/engine/src/connection-verify.test.ts",
    "packages/engine/src/context-assembler.ts",
    "packages/engine/src/control-store.test.ts",
    "packages/engine/src/control-store.ts",
    "packages/engine/src/coordination-control-store.ts",
    "packages/engine/src/coordination.ts",
    "packages/engine/src/credential-store.test.ts",
    "packages/engine/src/daemon-composition.test.ts",
    "packages/engine/src/daemon.ts",
    "packages/engine/src/event-publisher.test.ts",
    "packages/engine/src/external-harness-runtime.test.ts",
    "packages/engine/src/external-harness-runtime.ts",
    "packages/engine/src/granola-source.test.ts",
    "packages/engine/src/granola-source.ts",
    "packages/engine/src/harness-readiness.ts",
    "packages/engine/src/harness.ts",
    "packages/engine/src/interrupt-store.ts",
    "packages/engine/src/issue-tracker-router.test.ts",
    "packages/engine/src/model-catalog.test.ts",
    "packages/engine/src/operation-result.ts",
    "packages/engine/src/plugin.test.ts",
    "packages/engine/src/plugin.ts",
    "packages/engine/src/provider-bridge.ts",
    "packages/engine/src/provider-trigger-source.ts",
    "packages/engine/src/read-model.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
