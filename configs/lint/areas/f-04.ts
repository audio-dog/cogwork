import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/main/engine-supervisor-output.ts",
    "apps/desktop/src/main/engine-supervisor-profile.ts",
    "apps/desktop/src/main/engine-supervisor.ts",
    "apps/desktop/src/main/index.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
