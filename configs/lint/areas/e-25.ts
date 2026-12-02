import type { OxlintOverride } from "oxlint";

import { shekohexCoreRules } from "../oxlint/shekohex.ts";

export default {
  files: [
    "packages/engine/src/harness-readiness.ts",
    "packages/engine/src/harness.test.ts",
    "packages/engine/src/harness.ts",
    "packages/engine/src/issue-search-tool.test.ts",
    "packages/engine/src/issue-search-tool.ts",
    "packages/engine/src/json-event-stream.ts",
    "packages/engine/src/mcp-skill.ts",
    "packages/engine/src/model-catalog.test.ts",
    "packages/engine/src/model-catalog.ts",
    "packages/engine/src/park-notice.test.ts",
    "packages/engine/src/performance-issue-filer.test.ts",
    "packages/engine/src/performance-metrics.ts",
    "packages/engine/src/performance-regression-sensor.ts",
    "packages/engine/src/plugin.test.ts",
    "packages/engine/src/plugin.ts",
    "packages/engine/src/provider-adapter.ts",
  ],
  rules: shekohexCoreRules,
} satisfies OxlintOverride;
