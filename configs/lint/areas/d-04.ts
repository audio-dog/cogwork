import type { OxlintOverride } from "oxlint";

import { antiSlopGeneralRules } from "../oxlint/anti-slop.ts";

export default {
  files: [
    "apps/desktop/src/renderer/src/store/right-panel.ts",
    "apps/desktop/src/renderer/src/testing/configuration.tsx",
    "packages/engine/src/granola-source-adapters.ts",
    "packages/engine/src/granola-source-fixtures.ts",
    "packages/engine/src/hosted-plugin-install.test.ts",
    "packages/engine/src/plugin-fixtures.ts",
    "packages/engine/src/plugin-manifest.ts",
    "packages/engine/src/provider-runner.test.ts",
    "packages/engine/src/registry-errors.ts",
    "packages/engine/src/registry-loading.ts",
    "packages/engine/src/registry-lookup.ts",
    "packages/engine/src/registry-rows.ts",
    "packages/engine/src/resource-references.test.ts",
    "packages/engine/src/resource-references.ts",
    "packages/engine/src/workflow-action-plan-fixtures.ts",
    "packages/engine/src/workflow-action-plan-pull-requests.test.ts",
    "packages/engine/src/workflow-catalog.test.ts",
    "packages/engine/src/workflow-fixtures.ts",
    "packages/engine/src/workflow-lifecycle.test.ts",
    "packages/engine/src/workflow-run-access.ts",
    "packages/engine/src/workflow-run-cancel.test.ts",
    "packages/engine/src/workflow-run-checkout.test.ts",
    "packages/engine/src/workflow-run-fan-out.test.ts",
    "packages/engine/src/workflow-templates.test.ts",
  ],
  rules: antiSlopGeneralRules,
} satisfies OxlintOverride;
