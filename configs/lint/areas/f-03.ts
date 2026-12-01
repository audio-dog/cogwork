import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/main/engine-supervisor-fixtures.ts",
    "apps/desktop/src/main/engine-supervisor-output.test.ts",
    "apps/desktop/src/main/engine-supervisor-profile.test.ts",
    "apps/desktop/src/main/engine-supervisor-restart.test.ts",
    "apps/desktop/src/main/engine-supervisor-start.test.ts",
    "apps/desktop/src/main/engine-supervisor-stop.test.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
