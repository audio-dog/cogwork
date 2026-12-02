import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: ["apps/cli/src/platform.ts"],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
