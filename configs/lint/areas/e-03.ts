import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "apps/cli/src/platform-context-fs.test.ts",
    "apps/cli/src/platform-fixtures.ts",
    "apps/cli/src/platform-git-repository.test.ts",
    "apps/cli/src/platform-git.test.ts",
    "apps/cli/src/platform-setup-command.test.ts",
    "apps/cli/src/platform-worktree-fs.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
