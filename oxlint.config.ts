import { defineConfig } from "oxlint";

import f01 from "./configs/lint/areas/f-01.ts";
import f02 from "./configs/lint/areas/f-02.ts";
import f03 from "./configs/lint/areas/f-03.ts";
import f04 from "./configs/lint/areas/f-04.ts";
import f05 from "./configs/lint/areas/f-05.ts";
import f06 from "./configs/lint/areas/f-06.ts";
import f07 from "./configs/lint/areas/f-07.ts";
import f08 from "./configs/lint/areas/f-08.ts";
import f09 from "./configs/lint/areas/f-09.ts";
import f10 from "./configs/lint/areas/f-10.ts";
import f11 from "./configs/lint/areas/f-11.ts";
import f12 from "./configs/lint/areas/f-12.ts";
import f15 from "./configs/lint/areas/f-15.ts";
import f17 from "./configs/lint/areas/f-17.ts";
import f18 from "./configs/lint/areas/f-18.ts";
import f19 from "./configs/lint/areas/f-19.ts";
import f20 from "./configs/lint/areas/f-20.ts";
import f21 from "./configs/lint/areas/f-21.ts";
import f23 from "./configs/lint/areas/f-23.ts";
import antiSlop from "./configs/lint/oxlint/anti-slop.ts";
import effect from "./configs/lint/oxlint/effect.ts";
import shekohex from "./configs/lint/oxlint/shekohex.ts";

const useEffectMessage =
  "Direct useEffect() calls are not allowed. Refactor to derived state, event handlers, the key prop, or a data-fetching library. See .agents/skills/react-no-use-effect. If you must keep it, suppress inline with a reason.";

export default defineConfig({
  extends: [effect, antiSlop, shekohex],
  plugins: ["eslint", "typescript", "unicorn", "oxc", "react", "jsx-a11y", "vitest"],
  jsPlugins: ["./configs/lint/oxlint-plugin/index.ts"],
  categories: {
    correctness: "error",
  },
  options: {
    reportUnusedDisableDirectives: "error",
  },
  ignorePatterns: [
    "**/*.gen.ts",
    "configs/lint/tests/fixtures/**",
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".continue/**",
    ".cursor/**",
    ".gemini/**",
    ".opencode/**",
    ".pi/**",
    ".roo/**",
    ".windsurf/**",
    "configs/lint/anti-slop/**",
  ],
  rules: {
    "cogwork/no-bare-exit-failure": "error",
    "cogwork/no-effect-step-const-staging": "error",
    "cogwork/no-effect-sync-effect": "error",
    "cogwork/no-effect-sync-throw": "error",
    "cogwork/no-export-in-test": "error",
    "cogwork/no-native-button-mismatch": "error",
    "cogwork/no-schema-parse-options-annotation": "error",
    "cogwork/no-select-without-items": "error",
    "cogwork/no-side-effect-in-state-updater": "error",
    "cogwork/no-ternary-in-ternary-branch-function": "error",
    "eslint/no-nested-ternary": "error",
    "no-restricted-properties": [
      "error",
      {
        object: "process",
        property: "loadEnvFile",
        message:
          "Rule: do not load an environment file into process.env. Why: cogwork resolves environment references only from the process environment the daemon was started with, so a file read at startup is a configuration source no Connection records. Fix: read the value from the daemon process environment, or record it as a Connection.",
      },
      { object: "React", property: "useEffect", message: useEffectMessage },
    ],
    "unicorn/filename-case": ["error", { case: "kebabCase" }],
    "react/refs": "off",
    "react/set-state-in-effect": "off",
    "react/static-components": "off",
    "vitest/expect-expect": "off",
    "vitest/no-conditional-expect": "off",
    "vitest/require-mock-type-parameters": "off",
    "vitest/require-to-throw-message": "off",
    "vitest/valid-expect": "off",
    "vitest/valid-title": "off",
  },
  overrides: [
    {
      files: ["apps/desktop/src/**", "packages/ui/src/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            paths: [
              {
                name: "react",
                importNames: ["useEffect"],
                allowTypeImports: true,
                message: useEffectMessage,
              },
            ],
          },
        ],
      },
    },
    {
      files: [
        "apps/desktop/src/renderer/src/components/attention-board-card.tsx",
        "apps/desktop/src/renderer/src/components/operation-outcomes.tsx",
        "apps/desktop/src/renderer/src/components/operation-outcomes-actions.tsx",
        "apps/desktop/src/renderer/src/components/operation-outcomes-context.tsx",
        "apps/desktop/src/renderer/src/components/workflow-editor.tsx",
        "apps/desktop/src/renderer/src/daemon/atoms.ts",
        "apps/desktop/src/renderer/src/features/activity-session.tsx",
        "apps/desktop/src/renderer/src/features/use-daemon-limit.ts",
        "packages/cursor-acp/src/harness.ts",
        "packages/engine/src/control-store.ts",
        "packages/engine/src/control-store-boot.ts",
        "packages/engine/src/control-store-rows.ts",
        "packages/ui/src/hooks/use-mobile.ts",
      ],
      rules: {
        "react/refs": "error",
        "react/rules-of-hooks": "error",
        "react/set-state-in-effect": "error",
        "react/static-components": "error",
      },
    },
    {
      files: ["packages/ui/src/components/**"],
      rules: {
        "eslint/no-nested-ternary": "off",
      },
    },
    {
      files: ["**/routes/**"],
      rules: {
        "unicorn/filename-case": "off",
      },
    },
    {
      files: [
        "apps/desktop/src/main/desktop-notifications.test.ts",
        "apps/desktop/src/main/engine-supervisor-fixtures.ts",
        "apps/desktop/src/main/engine-supervisor-output.test.ts",
        "apps/desktop/src/main/engine-supervisor-profile.test.ts",
        "apps/desktop/src/main/engine-supervisor-restart.test.ts",
        "apps/desktop/src/main/engine-supervisor-start.test.ts",
        "apps/desktop/src/main/engine-supervisor-stop.test.ts",
        "apps/desktop/src/main/ipc-fixtures.ts",
        "apps/desktop/src/main/ipc-profiling.test.ts",
        "apps/desktop/src/main/ipc.test.ts",
        "apps/desktop/src/main/quit.test.ts",
        "apps/desktop/src/main/window.test.ts",
        "apps/desktop/src/renderer/src/components/provider-picker.test.tsx",
        "apps/desktop/src/renderer/src/components/traits-menu.test.tsx",
        "apps/desktop/src/renderer/src/components/workspace-setting-rows-render.test.tsx",
        "apps/desktop/src/renderer/src/features/attention-session.test.tsx",
        "apps/desktop/src/renderer/src/features/run-activity.test.ts",
        "apps/desktop/src/renderer/src/features/workflow-daemon-provider.test.tsx",
        "apps/desktop/src/renderer/src/features/workflow-session.test.tsx",
        "apps/desktop/src/renderer/src/features/workspace-record.test.ts",
        "packages/contracts/src/settings.test.ts",
        "packages/cursor-acp/src/model.test.ts",
        "packages/engine/src/control-store-convergence.test.ts",
        "packages/engine/src/control-store-creation.test.ts",
        "packages/engine/src/control-store-fail-closed.test.ts",
        "packages/engine/src/control-store-fixtures.ts",
        "packages/engine/src/control-store-locking.test.ts",
        "packages/engine/src/control-store-records.test.ts",
        "packages/engine/src/control-store-rename-shaped.test.ts",
        "packages/engine/src/control-store-run-pruning.test.ts",
        "packages/engine/src/coordination-fold.test.ts",
        "packages/engine/src/github/client-fixtures.ts",
        "packages/engine/src/github/client-issue-writes.test.ts",
        "packages/engine/src/github/client-issues.test.ts",
        "packages/engine/src/github/client-pull-requests.test.ts",
        "packages/engine/src/github/client-reviews.test.ts",
        "packages/engine/src/github/client-transport.test.ts",
        "packages/engine/src/github/client.test.ts",
        "packages/engine/src/github/trigger-source-pull-requests.test.ts",
        "packages/engine/src/linear/client-credentials.test.ts",
        "packages/engine/src/linear/oauth.test.ts",
        "packages/engine/src/linear/trigger-source.test.ts",
        "packages/engine/src/model-catalog.test.ts",
        "packages/engine/src/session-choice.test.ts",
      ],
      rules: {
        "vitest/expect-expect": "error",
        "vitest/no-conditional-expect": "error",
        "vitest/require-mock-type-parameters": "error",
        "vitest/require-to-throw-message": "error",
        "vitest/valid-expect": "error",
        "vitest/valid-title": "error",
        "vitest/no-duplicate-hooks": "error",
        "vitest/no-focused-tests": "error",
        "vitest/no-disabled-tests": "error",
      },
    },
    f01,
    f02,
    f03,
    f04,
    f05,
    f06,
    f07,
    f08,
    f09,
    f10,
    f11,
    f12,
    f15,
    f17,
    f18,
    f19,
    f20,
    f21,
    f23,
  ],
});
