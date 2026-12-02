import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: ["packages/engine/src/trigger-observation.test.ts"],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
