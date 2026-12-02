import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "packages/engine/src/linear/account.ts",
    "packages/engine/src/linear/client-credentials.test.ts",
    "packages/engine/src/linear/client.ts",
    "packages/engine/src/linear/host.ts",
    "packages/engine/src/linear/oauth.test.ts",
    "packages/engine/src/linear/oauth.ts",
    "packages/engine/src/linear/trigger-source.test.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
