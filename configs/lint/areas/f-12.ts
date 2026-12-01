import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: ["apps/desktop/src/renderer/src/features/workflow-session.test.tsx"],
  rules: effectStrictRules,
} satisfies OxlintOverride;
