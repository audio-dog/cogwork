import { fileURLToPath } from "node:url";

import { defineConfig } from "oxlint";

const genericRules = {
  "oxc/no-accumulating-spread": "error",
  "anti-slop/no-array-filter-map": "error",
  "anti-slop/no-reduce-accumulator-copy": "error",
  "anti-slop/no-chained-type-assertions": "error",
  "anti-slop/no-conditional-empty-object-spread": "error",
  "anti-slop/no-known-value-widening": "error",
  "anti-slop/no-module-mocking": "error",
  "anti-slop/no-object-parameters": "error",
  "anti-slop/no-reflect-apply": "error",
  "anti-slop/no-reflect-get": "error",
  "anti-slop/no-runtime-typeof": "error",
  "anti-slop/no-shape-in-symbol-names": "error",
  "anti-slop/no-unknown-parameters": "error",
  "anti-slop/no-unknown-returns": "error",
  "anti-slop/no-unknown-type-aliases": "error",
  "anti-slop/no-unsafe-dictionary-type": "error",
  "anti-slop/no-widen-then-assert": "error",
  "anti-slop/require-readable-spacing": "error",
  "anti-slop/require-safety-comment-for-type-assertion": "error",
} as const;

const effectRules = {
  "anti-slop-effect/no-manual-effect-error-tag": "error",
  "anti-slop-effect/no-manual-tag-comparison": "error",
  "anti-slop-effect/no-manual-tagged-construction": "error",
  "anti-slop-effect/no-service-constructor-imports": "error",
  "anti-slop-effect/prefer-effect-match": "error",
} as const;

const notYetPassing = {
  "anti-slop/require-readable-spacing": "off",
  "anti-slop/no-array-filter-map": "off",
  "anti-slop/no-reduce-accumulator-copy": "off",
  "anti-slop/no-conditional-empty-object-spread": "off",
  "anti-slop/no-known-value-widening": "off",
  "anti-slop/no-module-mocking": "off",
  "anti-slop/no-object-parameters": "off",
  "anti-slop/no-reflect-get": "off",
  "anti-slop/no-runtime-typeof": "off",
  "anti-slop/no-shape-in-symbol-names": "off",
  "anti-slop/no-unknown-parameters": "off",
  "anti-slop/no-unknown-returns": "off",
  "anti-slop/no-unsafe-dictionary-type": "off",
  "anti-slop/require-safety-comment-for-type-assertion": "off",
  "anti-slop-effect/no-manual-tag-comparison": "off",
  "anti-slop-effect/no-manual-tagged-construction": "off",
  "anti-slop-effect/no-service-constructor-imports": "off",
} as const;

export default defineConfig({
  jsPlugins: [
    { name: "anti-slop", specifier: fileURLToPath(import.meta.resolve("../anti-slop/index.ts")) },
    {
      name: "anti-slop-effect",
      specifier: fileURLToPath(import.meta.resolve("../anti-slop/effect/index.ts")),
    },
  ],
  rules: { ...genericRules, ...effectRules, ...notYetPassing },
  overrides: [
    {
      files: ["**/*.mjs"],
      rules: Object.fromEntries(Object.keys(effectRules).map((rule) => [rule, "off"])),
    },
  ],
});
