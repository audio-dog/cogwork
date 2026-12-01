import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/preload/index.ts",
    "configs/sensor/count-worktree-git-invocations.ts",
    "packages/claude-code/scripts/sync-models.ts",
    "packages/claude-code/src/harness-environment.test.ts",
    "packages/claude-code/src/harness-fixtures.ts",
    "packages/claude-code/src/harness-host.test.ts",
    "packages/claude-code/src/harness-native-arguments.ts",
    "packages/claude-code/src/harness.ts",
    "packages/claude-code/src/model.test.ts",
    "packages/claude-code/src/model.ts",
    "packages/claude-code/src/models.generated.ts",
    "packages/codex-cli/src/harness-fixtures.ts",
    "packages/codex-cli/src/harness.ts",
    "packages/codex-cli/src/model.test.ts",
    "packages/codex-cli/src/models.generated.ts",
    "packages/cursor-acp/scripts/sync-models.ts",
    "packages/cursor-acp/src/harness.test.ts",
    "packages/cursor-acp/src/harness.ts",
    "packages/cursor-acp/src/model.ts",
    "packages/cursor-acp/src/models.generated.ts",
    "packages/engine/src/linear/client-credentials.test.ts",
    "packages/engine/src/linear/client.test.ts",
    "packages/engine/src/linear/client.ts",
    "packages/engine/src/linear/host.test.ts",
    "packages/engine/src/linear/host.ts",
    "packages/engine/src/linear/oauth.test.ts",
    "packages/engine/src/linear/oauth.ts",
    "packages/engine/src/linear/trigger-source.test.ts",
    "packages/engine/src/testing/engine-test-layer.test.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
