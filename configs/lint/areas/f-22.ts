import type { OxlintOverride } from "oxlint";

import { effectStrictRules } from "../oxlint/effect.ts";

export default {
  files: [
    "packages/engine/src/github/cli-credential.ts",
    "packages/engine/src/github/client.test.ts",
    "packages/engine/src/github/client.ts",
    "packages/engine/src/github/host.test.ts",
    "packages/engine/src/github/host.ts",
    "packages/engine/src/github/performance-issue-filer.test.ts",
    "packages/engine/src/github/performance-issue-filer.ts",
    "packages/engine/src/github/provider.test.ts",
    "packages/engine/src/github/provider.ts",
    "packages/engine/src/github/pull-request-trigger-source.ts",
    "packages/engine/src/github/ready-to-merge.test.ts",
    "packages/engine/src/github/trigger-source-comments.test.ts",
    "packages/engine/src/github/trigger-source-fixtures.ts",
    "packages/engine/src/github/trigger-source-issue-labels.test.ts",
    "packages/engine/src/github/trigger-source-polling.test.ts",
    "packages/engine/src/github/trigger-source-pull-request-conditions.test.ts",
    "packages/engine/src/github/trigger-source-pull-requests.test.ts",
  ],
  rules: effectStrictRules,
} satisfies OxlintOverride;
