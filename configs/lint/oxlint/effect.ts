import { strict } from "@effect/tsgo/oxlint-presets";
import { defineConfig } from "oxlint";

const raisedAboveStrict = {
  "effecttsgo/any-unknown-in-error-context": "error",
  "effecttsgo/async-function": "error",
  "effecttsgo/crypto-random-uuid": "error",
  "effecttsgo/crypto-random-uuid-in-effect": "error",
  "effecttsgo/deterministic-keys": "error",
  "effecttsgo/effect-try-without-catch": "error",
  "effecttsgo/extends-native-error": "error",
  "effecttsgo/global-console": "error",
  "effecttsgo/global-console-in-effect": "error",
  "effecttsgo/global-date": "error",
  "effecttsgo/global-date-in-effect": "error",
  "effecttsgo/global-fetch": "error",
  "effecttsgo/global-fetch-in-effect": "error",
  "effecttsgo/global-json": "error",
  "effecttsgo/global-json-in-effect": "error",
  "effecttsgo/global-random": "error",
  "effecttsgo/global-random-in-effect": "error",
  "effecttsgo/global-timers": "error",
  "effecttsgo/global-timers-in-effect": "error",
  "effecttsgo/instance-of-schema": "error",
  "effecttsgo/missing-concurrency-option": "error",
  "effecttsgo/missing-effect-service-dependency": "error",
  "effecttsgo/nested-effect-gen-yield": "error",
  "effecttsgo/new-promise": "error",
  "effecttsgo/node-builtin-import": "error",
  "effecttsgo/process-env": "error",
  "effecttsgo/process-env-in-effect": "error",
  "effecttsgo/schema-sync": "error",
  "effecttsgo/unsafe-effect-type-assertion": "error",
} as const;

// ADR 0038 decision 10 turns these on in the stricter lint tier.
const offUntilStricterTier = {
  "effecttsgo/lazy-effect": "off",
  "effecttsgo/strict-boolean-expressions": "off",
  "effecttsgo/strict-effect-provide": "off",
  "effecttsgo/unstable-api-usage": "off",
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

const typeAwareRulesAsErrors = Object.fromEntries(typeAwareRules.map((rule) => [rule, "error"]));

const effectRules = Object.keys({ ...strict.rules, ...raisedAboveStrict });

export default defineConfig({
  extends: [strict],
  options: {
    typeAware: true,
  },
  rules: { ...raisedAboveStrict, ...offUntilStricterTier, ...typeAwareRulesAsErrors },
  overrides: [
    {
      files: ["**/*.mjs"],
      rules: Object.fromEntries([...effectRules, ...typeAwareRules].map((rule) => [rule, "off"])),
    },
  ],
});
