import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/contracts/src/workflow-diagnostic.ts",
    "packages/contracts/src/workflow-edit.test.ts",
    "packages/contracts/src/workflow-edit.ts",
    "packages/contracts/src/workflow-fixtures.ts",
    "packages/contracts/src/workflow-readiness.ts",
    "packages/contracts/src/workflow-validation.test.ts",
    "packages/contracts/src/workflow-validation.ts",
    "packages/contracts/src/workspace.test.ts",
    "packages/engine/src/authoring-tree.ts",
    "packages/engine/src/clock-source.test.ts",
    "packages/engine/src/clock-source.ts",
    "packages/engine/src/commands.ts",
    "packages/engine/src/connection-verify.ts",
    "packages/engine/src/connection.test.ts",
    "packages/engine/src/connection.ts",
    "packages/engine/src/context-assembler.test.ts",
    "packages/engine/src/control-store.test.ts",
    "packages/engine/src/control-store.ts",
    "packages/engine/src/coordination-contract.ts",
    "packages/engine/src/coordination-control-store.test.ts",
    "packages/engine/src/coordination-control-store.ts",
    "packages/engine/src/coordination-fold.test.ts",
    "packages/engine/src/coordination.ts",
    "packages/engine/src/crash-recovery.ts",
    "packages/engine/src/credential-store.test.ts",
    "packages/engine/src/credential-store.ts",
    "packages/engine/src/daemon-composition.test.ts",
    "packages/engine/src/daemon-event-bus.test.ts",
    "packages/engine/src/daemon-event-bus.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
