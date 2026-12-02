import { defineConfig } from "oxlint";

// Each area file is registered here once; an area ticket edits only its own area file.
import c01 from "./configs/lint/areas/c-01.ts";
import c02 from "./configs/lint/areas/c-02.ts";
import c03 from "./configs/lint/areas/c-03.ts";
import c04 from "./configs/lint/areas/c-04.ts";
import c05 from "./configs/lint/areas/c-05.ts";
import c06 from "./configs/lint/areas/c-06.ts";
import c07 from "./configs/lint/areas/c-07.ts";
import c08 from "./configs/lint/areas/c-08.ts";
import c09 from "./configs/lint/areas/c-09.ts";
import c10 from "./configs/lint/areas/c-10.ts";
import c11 from "./configs/lint/areas/c-11.ts";
import c12 from "./configs/lint/areas/c-12.ts";
import c13 from "./configs/lint/areas/c-13.ts";
import d01 from "./configs/lint/areas/d-01.ts";
import d02 from "./configs/lint/areas/d-02.ts";
import d03 from "./configs/lint/areas/d-03.ts";
import d04 from "./configs/lint/areas/d-04.ts";
import d05 from "./configs/lint/areas/d-05.ts";
import d06 from "./configs/lint/areas/d-06.ts";
import d07 from "./configs/lint/areas/d-07.ts";
import d08 from "./configs/lint/areas/d-08.ts";
import d09 from "./configs/lint/areas/d-09.ts";
import e01 from "./configs/lint/areas/e-01.ts";
import e02 from "./configs/lint/areas/e-02.ts";
import e03 from "./configs/lint/areas/e-03.ts";
import e04 from "./configs/lint/areas/e-04.ts";
import e05 from "./configs/lint/areas/e-05.ts";
import e06 from "./configs/lint/areas/e-06.ts";
import e07 from "./configs/lint/areas/e-07.ts";
import e08 from "./configs/lint/areas/e-08.ts";
import e09 from "./configs/lint/areas/e-09.ts";
import e10 from "./configs/lint/areas/e-10.ts";
import e11 from "./configs/lint/areas/e-11.ts";
import e12 from "./configs/lint/areas/e-12.ts";
import e13 from "./configs/lint/areas/e-13.ts";
import e14 from "./configs/lint/areas/e-14.ts";
import e15 from "./configs/lint/areas/e-15.ts";
import e16 from "./configs/lint/areas/e-16.ts";
import e17 from "./configs/lint/areas/e-17.ts";
import e18 from "./configs/lint/areas/e-18.ts";
import e19 from "./configs/lint/areas/e-19.ts";
import e20 from "./configs/lint/areas/e-20.ts";
import e21 from "./configs/lint/areas/e-21.ts";
import e22 from "./configs/lint/areas/e-22.ts";
import e23 from "./configs/lint/areas/e-23.ts";
import e24 from "./configs/lint/areas/e-24.ts";
import e25 from "./configs/lint/areas/e-25.ts";
import e26 from "./configs/lint/areas/e-26.ts";
import e27 from "./configs/lint/areas/e-27.ts";
import e28 from "./configs/lint/areas/e-28.ts";
import e29 from "./configs/lint/areas/e-29.ts";
import e30 from "./configs/lint/areas/e-30.ts";
import e31 from "./configs/lint/areas/e-31.ts";
import e32 from "./configs/lint/areas/e-32.ts";
import e33 from "./configs/lint/areas/e-33.ts";
import e34 from "./configs/lint/areas/e-34.ts";
import e35 from "./configs/lint/areas/e-35.ts";
import e36 from "./configs/lint/areas/e-36.ts";
import e37 from "./configs/lint/areas/e-37.ts";
import e38 from "./configs/lint/areas/e-38.ts";
import e39 from "./configs/lint/areas/e-39.ts";
import e40 from "./configs/lint/areas/e-40.ts";
import e41 from "./configs/lint/areas/e-41.ts";
import e42 from "./configs/lint/areas/e-42.ts";
import e43 from "./configs/lint/areas/e-43.ts";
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
import f16 from "./configs/lint/areas/f-16.ts";
import f17 from "./configs/lint/areas/f-17.ts";
import f18 from "./configs/lint/areas/f-18.ts";
import f19 from "./configs/lint/areas/f-19.ts";
import f20 from "./configs/lint/areas/f-20.ts";
import f21 from "./configs/lint/areas/f-21.ts";
import f22 from "./configs/lint/areas/f-22.ts";
import f23 from "./configs/lint/areas/f-23.ts";
import f24 from "./configs/lint/areas/f-24.ts";
import h01 from "./configs/lint/areas/h-01.ts";
import h02 from "./configs/lint/areas/h-02.ts";
import h03 from "./configs/lint/areas/h-03.ts";
import t01 from "./configs/lint/areas/t-01.ts";
import t02 from "./configs/lint/areas/t-02.ts";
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
    f16,
    f17,
    f18,
    f19,
    f20,
    f21,
    f22,
    f23,
    c01,
    c02,
    c03,
    c04,
    c05,
    c06,
    c07,
    c08,
    c10,
    f24,
    t01,
    c09,
    t02,
    c11,
    c12,
    c13,
    e07,
    e20,
    e34,
    d04,
    e40,
    d08,
    d05,
    d01,
    d07,
    d02,
    d03,
    d06,
    d09,
    e01,
    e02,
    e03,
    e04,
    e05,
    e06,
    e08,
    e09,
    e10,
    e11,
    e12,
    e13,
    e14,
    e15,
    e16,
    e17,
    e18,
    e19,
    e21,
    e22,
    e23,
    e24,
    e25,
    e26,
    e27,
    e28,
    e29,
    e30,
    e31,
    e32,
    e33,
    e35,
    e36,
    e37,
    e38,
    e39,
    e41,
    e42,
    e43,
    h01,
    h02,
    h03,
  ],
});
