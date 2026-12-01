import { fileURLToPath } from "node:url";

import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Schema from "effect/Schema";
import { defineConfig } from "oxlint";

const CoreConfig = Schema.fromJsonString(
  Schema.Struct({
    jsPlugins: Schema.Array(Schema.Struct({ name: Schema.String, specifier: Schema.String })),
    rules: Schema.Record(Schema.String, Schema.Unknown),
  }),
);

const core = await FileSystem.FileSystem.pipe(
  Effect.flatMap((fs) => fs.readFileString(fileURLToPath(import.meta.resolve("@shekohex/oxc-effect/core")))),
  Effect.flatMap(Schema.decodeUnknownEffect(CoreConfig)),
  Effect.provide(NodeFileSystem.layer),
  Effect.runPromise,
);

const coreRules = Object.keys(core.rules);

const repeatsOfficialRule = {
  "effect/prefer-effect-config": "off",
  "effect/prefer-effect-fn": "off",
  "effect/prefer-effect-file-system": "off",
  "effect/prefer-schema-json": "off",
  "effect/prefer-effect-date-time": "off",
  "effect/prefer-effect-async": "off",
  "effect/no-effect-as": "off",
  "effect/prefer-effect-http-client": "off",
  "effect/prefer-effect-logging": "off",
  "effect/prefer-effect-scheduling": "off",
  "effect/require-return-yield-effect-terminal": "off",
  "effect/prefer-effect-random": "off",
  "effect/no-effect-sync-console": "off",
  "effect/no-schema-sync-in-effect-generator": "off",
  "effect/no-native-current-time": "off",
} as const;

const notYetPassing = {
  "effect/no-branch-in-object": "off",
  "effect/no-call-tower": "off",
  "effect/no-effect-callback": "off",
  "effect/no-effect-catch-ladder": "off",
  "effect/no-effect-never": "off",
  "effect/no-effect-run-in-test": "off",
  "effect/no-effect-side-effect-wrapper": "off",
  "effect/no-effect-sleep-in-test": "off",
  "effect/no-effect-succeed-variable": "off",
  "effect/no-fragmented-const-assembly": "off",
  "effect/no-inline-runtime-provide": "off",
  "effect/no-option-effect-branch": "off",
  "effect/no-pipe-ladder": "off",
  "effect/no-pipeline-fragment-staging": "off",
  "effect/no-return-in-arrow": "off",
  "effect/no-return-null": "off",
  "effect/no-throw-in-effect-generator": "off",
  "effect/no-try-catch": "off",
  "effect/prefer-effect-vitest": "off",
  "effect/prevent-dynamic-imports": "off",
  "effect/warn-effect-sync-wrapper": "off",
} as const;

export const shekohexCoreRules = {
  ...Object.fromEntries(coreRules.map((rule) => [rule, "error"])),
  ...repeatsOfficialRule,
  "effect/prefer-effect-test-layer": "off",
};

export default defineConfig({
  jsPlugins: [...core.jsPlugins],
  rules: { ...shekohexCoreRules, ...notYetPassing },
  overrides: [
    {
      files: ["**/*.mjs"],
      rules: Object.fromEntries(coreRules.map((rule) => [rule, "off"])),
    },
  ],
});
