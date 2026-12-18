import { defineConfig } from "oxlint";

import antiSlop from "./configs/lint/oxlint/anti-slop.ts";
import effect from "./configs/lint/oxlint/effect.ts";
import {
  moduleImportOverrides,
  modulesUnderRule,
  sourceImportOverride,
  unlistedFolderOverride,
} from "./configs/lint/oxlint/module-table.ts";
import shekohex from "./configs/lint/oxlint/shekohex.ts";

const useEffectMessage =
  "Direct useEffect() calls are not allowed. Refactor to derived state, event handlers, the key prop, or a data-fetching library. See .agents/skills/react-no-use-effect. If you must keep it, suppress inline with a reason.";

export default defineConfig({
  extends: [effect, antiSlop, shekohex],
  plugins: ["eslint", "typescript", "unicorn", "oxc", "react", "jsx-a11y", "vitest", "import"],
  jsPlugins: ["./configs/lint/oxlint-plugin/index.ts"],
  categories: {
    correctness: "error",
  },
  options: {
    reportUnusedDisableDirectives: "error",
  },
  ignorePatterns: ["**/*.gen.ts", "configs/lint/anti-slop/**", "configs/lint/tests/fixtures/**"],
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
    "import/default": "off",
    "import/namespace": "off",
    "import/no-cycle": "error",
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
    "react/rules-of-hooks": "error",
    "vitest/no-duplicate-hooks": "error",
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
    sourceImportOverride,
    unlistedFolderOverride,
    ...moduleImportOverrides(modulesUnderRule),
  ],
});
