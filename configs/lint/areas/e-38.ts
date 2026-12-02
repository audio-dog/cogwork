import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/linear/adapter.ts",
    "packages/engine/src/linear/client-credentials.test.ts",
    "packages/engine/src/linear/client-credentials.ts",
    "packages/engine/src/linear/client.test.ts",
    "packages/engine/src/linear/client.ts",
    "packages/engine/src/linear/host.test.ts",
    "packages/engine/src/linear/host.ts",
    "packages/engine/src/linear/oauth.test.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
