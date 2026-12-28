import * as Arr from "effect/Array";
import * as Match from "effect/Match";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import {
  settingDefinitionOf,
  type SettingControl,
  type SettingDefinition,
  type SettingDefinitionScope,
  type SettingFamily,
} from "./definitions";

export type SettingsFileKind = "machine" | "projectFile" | "project";

export type SettingSource = "default" | SettingsFileKind;

export type SettingValues = Readonly<Record<string, Schema.Json>>;

export interface SettingsLayers {
  readonly machine: SettingValues;
  readonly project: {
    readonly projectFile: SettingValues;
    readonly project: SettingValues;
  } | null;
}

export interface SettingProblem {
  readonly kind: "UnknownKey" | "ScopeNotPermitted" | "ValueNotValid";
  readonly file: SettingsFileKind;
  readonly key: string;
  readonly message: string;
}

export interface ResolvedSetting<A, Offer> {
  readonly value: A;
  readonly source: SettingSource;
  readonly offered: Option.Option<Offer>;
  readonly problems: ReadonlyArray<SettingProblem>;
}

const fileOfScope: Readonly<Record<SettingDefinitionScope, SettingsFileKind>> = {
  SettingsProfile: "machine",
  RuntimeHost: "machine",
  ProjectInput: "projectFile",
  PrivateProjectOverlay: "project",
};

const filesFromHighToLow = ["project", "projectFile", "machine"] as const;

const noProject = { project: {}, projectFile: {} };

const expectedByControl = Match.type<SettingControl>().pipe(
  Match.discriminatorsExhaustive("kind")({
    switch: () => "true or false",
    select: ({ options }) => options.map(({ value }) => `"${value}"`).join(", "),
    number: ({ minimum, maximum, valueWhenTurnedOn }) => {
      const range = `a number from ${minimum} to ${maximum}`;
      return valueWhenTurnedOn === undefined ? range : `null or ${range}`;
    },
    text: () => "a text",
  }),
);

export const expectedSettingValue = ({ expected, control }: SettingDefinition<unknown>) =>
  expected ?? (control ? expectedByControl(control) : "a valid value");

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Json));

const jsonText = (value: Schema.Json) => Option.getOrElse(encodeJson(value), () => "The value");

const readKey = <A>(
  definition: SettingDefinition<unknown>,
  schema: Schema.Codec<A, unknown>,
  file: SettingsFileKind,
  values: SettingValues,
): Result.Result<Option.Option<A>, SettingProblem> => {
  const { key, scopes } = definition;
  const value = Object.hasOwn(values, key) ? values[key] : undefined;
  if (value === undefined) return Result.succeed(Option.none());
  if (!scopes.some((scope) => fileOfScope[scope] === file)) {
    return Result.fail({
      kind: "ScopeNotPermitted",
      file,
      key,
      message: "This file cannot hold this setting. The key is ignored.",
    });
  }
  return Schema.decodeResult(schema)(value).pipe(
    Result.mapBoth({
      onSuccess: Option.some,
      onFailure: () => ({
        kind: "ValueNotValid" as const,
        file,
        key,
        message: `${jsonText(value)} is not valid. Expected ${expectedSettingValue(definition)}. The value is ignored.`,
      }),
    }),
  );
};

const readFile = <A, Offer>(
  definition: SettingDefinition<A, Offer>,
  file: SettingsFileKind,
  values: SettingValues,
) => {
  const offerSchema = file === "projectFile" ? definition.projectFileOffer : undefined;
  if (offerSchema) {
    return Result.map(readKey(definition, offerSchema, file, values), (offered) => ({
      fromFile: Option.none<{ readonly value: A; readonly source: SettingsFileKind }>(),
      offered,
    }));
  }
  return Result.map(readKey(definition, definition.schema, file, values), (read) => ({
    fromFile: Option.map(read, (value) => ({ value, source: file })),
    offered: Option.none<Offer>(),
  }));
};

export const resolveSetting = <A, Offer>(
  definition: SettingDefinition<A, Offer>,
  layers: SettingsLayers,
): ResolvedSetting<A, Offer> => {
  const valuesByFile = { ...(layers.project ?? noProject), machine: layers.machine };
  const reads = filesFromHighToLow.map((file) => readFile(definition, file, valuesByFile[file]));
  const accepted = Arr.getSuccesses(reads);
  const effective = Option.firstSomeOf(accepted.map(({ fromFile }) => fromFile));
  const { value, source } = Option.getOrElse(effective, () => ({
    value: definition.default,
    source: "default" as const,
  }));
  return {
    value,
    source,
    offered: Option.firstSomeOf(accepted.map(({ offered }) => offered)),
    problems: Arr.getFailures(reads),
  };
};

export const settingsFileProblems = (
  definitions: ReadonlyArray<SettingDefinition<unknown>>,
  file: SettingsFileKind,
  values: SettingValues,
  families?: ReadonlyArray<SettingFamily<unknown>>,
) => {
  const reads = Object.keys(values)
    .filter((key) => key !== "$schema")
    .map((key) =>
      Option.match(settingDefinitionOf(key, definitions, families), {
        onNone: () =>
          Result.fail<SettingProblem>({
            kind: "UnknownKey",
            file,
            key,
            message: "Cogwork has no setting with this key. The key is ignored.",
          }),
        onSome: (definition) => readFile(definition, file, values),
      }),
    );
  return Arr.getFailures(reads);
};
