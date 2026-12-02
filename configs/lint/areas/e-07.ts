import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: ["apps/cli/src/workspace-commands.ts", "apps/cli/src/worktree-commands.ts"],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
