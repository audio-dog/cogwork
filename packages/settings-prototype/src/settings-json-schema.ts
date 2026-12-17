import type * as JsonSchema from "effect/JsonSchema";
import * as Schema from "effect/Schema";

import { KeybindingRule } from "./keybinding-rule";
import {
  settingsFileOfScope,
  type SettingDefinition,
  type SettingFamily,
  type SettingRegistry,
  type SettingsFileKind,
} from "./setting-definition";

const draft = "https://json-schema.org/draft/2020-12/schema";

/**
 * `allowComments` and `allowTrailingCommas` are not JSON Schema. The JSON language service of
 * VS Code reads them from the schema of a file, and then it reports no error for a comment in a
 * file that it opened as `json`, not as `jsonc`.
 */
const editorKeywords = { allowComments: true, allowTrailingCommas: true };

const fileTitles: Readonly<Record<SettingsFileKind, string>> = {
  machine: "Cogwork settings for this machine",
  projectFile: "Cogwork Project file",
  project: "Cogwork settings of one Project on this machine",
};

const permits = (scopes: SettingDefinition<unknown>["scopes"], file: SettingsFileKind) =>
  scopes.some((scope) => settingsFileOfScope[scope] === file);

const described = (definition: SettingDefinition<unknown>) =>
  definition.schema.annotate({
    title: definition.title,
    description: definition.description,
    default: definition.default,
  });

/**
 * The identity part must be `Schema.String` with no check. With a check, such as
 * `Schema.NonEmptyString`, Effect cannot make an exact pattern, and it gives `propertyNames` and
 * one schema for all other keys in place of `patternProperties`.
 */
const familyRecord = (family: SettingFamily<unknown>) =>
  Schema.Record(
    Schema.TemplateLiteral([`${family.family}.`, Schema.String, `.${family.field}`]),
    described(family.of(`<${family.identityTitle}>`)),
  );

const standalone = (
  document: ReturnType<typeof Schema.toJsonSchemaDocument>,
  title: string,
): JsonSchema.JsonSchema => ({
  $schema: draft,
  title,
  ...document.schema,
  ...(Object.keys(document.definitions).length === 0 ? {} : { $defs: document.definitions }),
  ...editorKeywords,
});

export interface SettingsJsonSchemaOptions {
  readonly file: SettingsFileKind;
  /**
   * The identities that Cogwork knows for a family, such as the paths of the Repositories of a
   * Project. An editor completes a key only when the schema names it, so each one becomes a key.
   */
  readonly identities?: Readonly<Record<string, ReadonlyArray<string>>>;
}

/** The JSON Schema of one Settings file, for an editor. An unknown key is an error in the editor. */
export const settingsJsonSchema = (registry: SettingRegistry, options: SettingsJsonSchemaOptions) => {
  const families = registry.families.filter((family) => permits(family.of("x").scopes, options.file));
  const known = families.flatMap((family) =>
    (options.identities?.[family.family] ?? []).map((identity) => family.of(identity)),
  );
  const definitions = [
    ...registry.definitions.filter((definition) => permits(definition.scopes, options.file)),
    ...known,
  ];
  const fields = Object.fromEntries([
    ["$schema", Schema.optionalKey(Schema.String)],
    ...definitions.map((definition) => [definition.key, Schema.optionalKey(described(definition))]),
  ]);
  const document = Schema.toJsonSchemaDocument(
    Schema.StructWithRest(Schema.Struct(fields), families.map(familyRecord)),
    { onExcessProperty: "error" },
  );
  return standalone(document, fileTitles[options.file]);
};

export const keybindingsJsonSchema = () =>
  standalone(
    Schema.toJsonSchemaDocument(Schema.Array(KeybindingRule), { onExcessProperty: "error" }),
    "Cogwork keybindings",
  );

export const jsonSchemaText = (schema: JsonSchema.JsonSchema) => `${JSON.stringify(schema, null, 2)}\n`;
