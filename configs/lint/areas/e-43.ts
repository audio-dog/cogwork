import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/desktop/src/preload/index.ts",
    "configs/sensor/count-worktree-git-invocations.ts",
    "packages/claude-code/src/harness-fixtures.ts",
    "packages/claude-code/src/harness-host.test.ts",
    "packages/claude-code/src/harness.ts",
    "packages/claude-code/src/model.ts",
    "packages/engine/src/testing/log-probe.ts",
    "packages/process-diagnostics/src/process-profiler.test.ts",
    "packages/process-diagnostics/src/process-profiler.ts",
    "packages/ui/src/components/field.tsx",
    "packages/ui/src/components/sidebar.tsx",
    "packages/ui/src/hooks/use-mobile.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
