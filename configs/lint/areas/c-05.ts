import type { OxlintOverride } from "oxlint";

import { antiSlopEffectRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/contracts/src/board.test.ts",
    "packages/contracts/src/connection.test.ts",
    "packages/contracts/src/coordination.test.ts",
    "packages/contracts/src/coordination.ts",
    "packages/contracts/src/daemon.test.ts",
    "packages/contracts/src/harness.test.ts",
    "packages/contracts/src/plugin.test.ts",
    "packages/contracts/src/principal.ts",
    "packages/contracts/src/rpc.test.ts",
    "packages/contracts/src/settings.test.ts",
    "packages/engine/src/run-completion.test.ts",
    "packages/engine/src/run-completion.ts",
    "packages/engine/src/run-plan-mcp.test.ts",
    "packages/engine/src/scheduler.test.ts",
    "packages/engine/src/start-over-fixtures.ts",
    "packages/engine/src/start-over.test.ts",
    "packages/engine/src/start-over.ts",
    "packages/engine/src/subagent-runner.test.ts",
    "packages/engine/src/subagent-runner.ts",
    "packages/engine/src/tool-gate-fixtures.ts",
    "packages/engine/src/tool-gate-http.ts",
    "packages/engine/src/tool-gate.test.ts",
    "packages/engine/src/tool-gate.ts",
    "packages/engine/src/tools/errors.ts",
    "packages/engine/src/workspace-registry-authoring-trees.test.ts",
    "packages/engine/src/workspace-registry-identity.test.ts",
    "packages/engine/src/workspace-registry-registration.test.ts",
    "packages/engine/src/workspace-registry-repository.test.ts",
    "packages/engine/src/worktree-setup-tool.test.ts",
  ],
  rules: antiSlopEffectRules,
} satisfies OxlintOverride;
