import type { OxlintOverride } from "oxlint";

import { typeAwareCorrectnessRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/engine/src/connection.test.ts",
    "packages/engine/src/external-harness-runtime.test.ts",
    "packages/engine/src/harness-readiness.ts",
    "packages/engine/src/harness.test.ts",
    "packages/engine/src/provider-runner.test.ts",
    "packages/engine/src/replay-harness.test.ts",
    "packages/engine/src/run-ledger.ts",
    "packages/engine/src/run-plan-resolution.ts",
    "packages/engine/src/subagent-file.ts",
    "packages/engine/src/watch-activity.test.ts",
    "packages/engine/src/workflow-action-plan-parking.test.ts",
    "packages/engine/src/workflow-action-plan-pull-requests.test.ts",
    "packages/engine/src/workflow-action-plan-slack.test.ts",
    "packages/engine/src/workflow-action-plan.ts",
    "packages/engine/src/workflow-run-fixtures.ts",
    "packages/engine/src/workflow-run-run-plan.test.ts",
    "packages/engine/src/workflow-run-touchpoints.ts",
    "packages/engine/src/workspace-registry-authoring-trees.test.ts",
    "packages/engine/src/workspace-registry-identity.test.ts",
    "packages/engine/src/workspace-registry-registration.test.ts",
    "packages/engine/src/workspace-registry-repository.test.ts",
    "packages/engine/src/worktree.ts",
  ],
  rules: typeAwareCorrectnessRules,
} satisfies OxlintOverride;
