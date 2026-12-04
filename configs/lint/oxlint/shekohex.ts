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

const coreRulesAsErrors = Object.fromEntries(coreRules.map((rule) => [rule, "error"]));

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

export default defineConfig({
  jsPlugins: [...core.jsPlugins],
  rules: {
    ...coreRulesAsErrors,
    ...repeatsOfficialRule,
    "effect/prefer-effect-test-layer": "off",
    "effect/no-react-state": "error",
  },
  overrides: [
    {
      files: ["packages/ui/**"],
      rules: { "effect/no-react-state": "off" },
    },
    {
      files: ["**/*.mjs"],
      rules: Object.fromEntries(coreRules.map((rule) => [rule, "off"])),
    },
  ],
});
