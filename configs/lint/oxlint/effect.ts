import { strict } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";

const severityFromTsconfig = {
  "effecttsgo/any-unknown-in-error-context": "error",
  "effecttsgo/async-function": "error",
  "effecttsgo/crypto-random-uuid": "error",
  "effecttsgo/crypto-random-uuid-in-effect": "error",
  "effecttsgo/deterministic-keys": "error",
  "effecttsgo/extends-native-error": "error",
  "effecttsgo/global-console": "error",
  "effecttsgo/global-console-in-effect": "error",
  "effecttsgo/global-date": "error",
  "effecttsgo/global-date-in-effect": "error",
  "effecttsgo/global-error-in-effect-catch": "error",
  "effecttsgo/global-error-in-effect-failure": "error",
  "effecttsgo/global-fetch": "error",
  "effecttsgo/global-fetch-in-effect": "error",
  "effecttsgo/global-json-in-effect": "error",
  "effecttsgo/global-random": "error",
  "effecttsgo/global-random-in-effect": "error",
  "effecttsgo/global-timers": "error",
  "effecttsgo/global-timers-in-effect": "error",
  "effecttsgo/instance-of-schema": "error",
  "effecttsgo/lazy-effect": "off",
  "effecttsgo/leaking-requirements": "error",
  "effecttsgo/missing-effect-service-dependency": "error",
  "effecttsgo/new-promise": "error",
  "effecttsgo/node-builtin-import": "error",
  "effecttsgo/process-env": "error",
  "effecttsgo/process-env-in-effect": "error",
  "effecttsgo/schema-class-object-literal": "error",
  "effecttsgo/schema-sync-in-effect": "error",
  "effecttsgo/strict-boolean-expressions": "off",
  "effecttsgo/strict-effect-provide": "off",
  "effecttsgo/unknown-in-effect-catch": "error",
  "effecttsgo/unstable-api-usage": "off",
  "effecttsgo/unsafe-effect-type-assertion": "error",
} as const;

const extraEffectRules = {
  "effecttsgo/effect-try-without-catch": "error",
  "effecttsgo/global-json": "error",
  "effecttsgo/missing-concurrency-option": "error",
  "effecttsgo/schema-sync": "error",
} as const;

const typeAwareRules = [
  "typescript/await-thenable",
  "typescript/no-array-delete",
  "typescript/no-base-to-string",
  "typescript/no-duplicate-type-constituents",
  "typescript/no-floating-promises",
  "typescript/no-for-in-array",
  "typescript/no-implied-eval",
  "typescript/no-meaningless-void-operator",
  "typescript/no-misused-spread",
  "typescript/no-redundant-type-constituents",
  "typescript/no-unsafe-unary-minus",
  "typescript/no-useless-default-assignment",
  "typescript/require-array-sort-compare",
  "typescript/restrict-template-expressions",
  "typescript/unbound-method",
];

const notYetPassing = {
  "effecttsgo/all-of-map-to-for-each": "off",
  "effecttsgo/any-unknown-in-error-context": "off",
  "effecttsgo/async-function": "off",
  "effecttsgo/deterministic-keys": "off",
  "effecttsgo/effect-map-void": "off",
  "effecttsgo/effect-try-without-catch": "off",
  "effecttsgo/effect-succeed-with-undefined": "off",
  "effecttsgo/flat-map-conditional-to-filter-or-fail": "off",
  "effecttsgo/flat-map-map-to-zip-with": "off",
  "effecttsgo/flat-map-to-tap": "off",
  "effecttsgo/floating-effect": "off",
  "effecttsgo/global-console": "off",
  "effecttsgo/global-date": "off",
  "effecttsgo/global-date-in-effect": "off",
  "effecttsgo/global-json": "off",
  "effecttsgo/global-json-in-effect": "off",
  "effecttsgo/global-random": "off",
  "effecttsgo/instance-of-schema": "off",
  "effecttsgo/manual-metric-tap-to-track": "off",
  "effecttsgo/map-const-to-as": "off",
  "effecttsgo/match-boolean-to-is-success": "off",
  "effecttsgo/missing-concurrency-option": "off",
  "effecttsgo/multiple-effect-provide": "off",
  "effecttsgo/new-promise": "off",
  "effecttsgo/node-builtin-import": "off",
  "effecttsgo/on-exit-failure-to-on-error": "off",
  "effecttsgo/prefer-succeed-some-or-none": "off",
  "effecttsgo/prefer-typed-schema-decoder": "off",
  "effecttsgo/process-env": "off",
  "effecttsgo/run-effect-inside-effect": "off",
  "effecttsgo/schema-class-missing-brand": "off",
  "effecttsgo/schema-class-object-literal": "off",
  "effecttsgo/schema-number": "off",
  "effecttsgo/schema-sync": "off",
  "effecttsgo/schema-sync-in-effect": "off",
  "effecttsgo/timeout-catch-tag-to-timeout-or-else": "off",
  "typescript/no-base-to-string": "off",
  "typescript/no-floating-promises": "off",
  "typescript/no-misused-spread": "off",
  "typescript/no-redundant-type-constituents": "off",
  "typescript/no-useless-default-assignment": "off",
  "typescript/require-array-sort-compare": "off",
  "typescript/restrict-template-expressions": "off",
  "typescript/unbound-method": "off",
} as const;

const effectSeverity: Record<string, unknown> = {
  ...strict.rules,
  ...severityFromTsconfig,
  ...extraEffectRules,
};

const effectRules = Object.keys(effectSeverity);

export const effectStrictRules = Object.fromEntries(
  Object.keys(notYetPassing)
    .filter((rule) => rule.startsWith("effecttsgo/") && effectSeverity[rule] !== "off")
    .map((rule) => [rule, "error"]),
);

export default defineConfig({
  extends: [strict],
  options: {
    typeAware: true,
  },
  rules: { ...severityFromTsconfig, ...extraEffectRules, ...notYetPassing },
  overrides: [
    {
      files: ["**/*.mjs"],
      rules: Object.fromEntries([...effectRules, ...typeAwareRules].map((rule) => [rule, "off"])),
    },
  ],
});
