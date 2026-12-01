import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "apps/desktop/src/main/ipc-fixtures.ts",
    "apps/desktop/src/main/ipc-profiling.test.ts",
    "apps/desktop/src/main/ipc-renderer-trust.test.ts",
    "apps/desktop/src/main/ipc.test.ts",
    "apps/desktop/src/main/process-health.ts",
    "apps/desktop/src/main/quit.test.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
