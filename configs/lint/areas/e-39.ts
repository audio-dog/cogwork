import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: ["packages/engine/src/linear/trigger-source.test.ts"],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
