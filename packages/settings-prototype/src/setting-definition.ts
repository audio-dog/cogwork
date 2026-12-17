import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

/** The target names of ADR 0060. On `main` the last two are the Workspace input and the Private workspace overlay. */
export type SettingScope = "SettingsProfile" | "RuntimeHost" | "ProjectInput" | "PrivateProjectOverlay";

export type SettingsFileKind = "machine" | "projectFile" | "project";

export type SettingSource = "default" | SettingsFileKind;

export const settingsFileOfScope: Readonly<Record<SettingScope, SettingsFileKind>> = {
  SettingsProfile: "machine",
  RuntimeHost: "machine",
  ProjectInput: "projectFile",
  PrivateProjectOverlay: "project",
};

/**
 * What a value in the Project file is (ADR 0069). `data` applies immediately. `offer-to-import` is
 * never a source of the value. `offer-to-turn-on` applies only while a person turned on its exact text.
 */
export type ProjectFileValue = "data" | "offer-to-import" | "offer-to-turn-on";

export interface SettingDefinition<A> {
  readonly key: string;
  readonly schema: Schema.Codec<A>;
  readonly default: A;
  readonly scopes: ReadonlyArray<SettingScope>;
  readonly title: string;
  readonly description: string;
  readonly fileOnly: boolean;
  readonly toolCanChange: boolean;
  readonly projectFileValue: ProjectFileValue;
}

interface SettingOptions<A> {
  readonly key: string;
  readonly schema: Schema.Codec<A>;
  readonly default: NoInfer<A>;
  readonly scopes: ReadonlyArray<SettingScope>;
  readonly title: string;
  readonly description: string;
  readonly fileOnly?: boolean;
  readonly toolCanChange?: boolean;
  readonly projectFileValue?: ProjectFileValue;
}

export const setting = <A>(options: SettingOptions<A>): SettingDefinition<A> => ({
  fileOnly: false,
  toolCanChange: true,
  projectFileValue: "data",
  ...options,
});

/**
 * A switch for a thing that a person adds. Its key is `<family>.<identity>.<field>`. The family and
 * the field have no dot, so the first dot and the last dot of a key give the three parts, and the
 * identity can hold `.` and `/`. Git reads `branch.<name>.remote` with the same rule.
 */
export interface SettingFamily<A> {
  readonly family: string;
  readonly field: string;
  readonly identityTitle: string;
  readonly of: (identity: string) => SettingDefinition<A>;
}

interface SettingFamilyOptions<A> extends Omit<SettingOptions<A>, "key" | "title"> {
  readonly family: string;
  readonly field: string;
  readonly identityTitle: string;
  readonly title: (identity: string) => string;
}

export const identityKey = (family: string, identity: string, field: string) =>
  `${family}.${identity}.${field}`;

export const settingFamily = <A>(options: SettingFamilyOptions<A>): SettingFamily<A> => {
  const { family, field, identityTitle, title, ...rest } = options;
  return {
    family,
    field,
    identityTitle,
    of: (identity) => setting({ ...rest, key: identityKey(family, identity, field), title: title(identity) }),
  };
};

export interface IdentityKeyParts {
  readonly family: string;
  readonly identity: string;
  readonly field: string;
}

export const identityKeyParts = (key: string): Option.Option<IdentityKeyParts> => {
  const first = key.indexOf(".");
  const last = key.lastIndexOf(".");
  if (first === -1 || last <= first + 1) return Option.none();
  return Option.some({
    family: key.slice(0, first),
    identity: key.slice(first + 1, last),
    field: key.slice(last + 1),
  });
};

export interface SettingRegistry {
  readonly definitions: ReadonlyArray<SettingDefinition<unknown>>;
  readonly families: ReadonlyArray<SettingFamily<unknown>>;
  /** The definition of a key of a Settings file. A key of a family gives the definition of that identity. */
  readonly lookup: (key: string) => Option.Option<SettingDefinition<unknown>>;
}

export const makeSettingRegistry = (
  definitions: ReadonlyArray<SettingDefinition<unknown>>,
  families: ReadonlyArray<SettingFamily<unknown>>,
): SettingRegistry => {
  const fixed = new Map(definitions.map((definition) => [definition.key, definition]));
  const familyOf = (parts: IdentityKeyParts) =>
    Option.fromNullishOr(
      families.find((candidate) => candidate.family === parts.family && candidate.field === parts.field),
    ).pipe(Option.map((found) => found.of(parts.identity)));
  return {
    definitions,
    families,
    lookup: (key) =>
      Option.fromNullishOr(fixed.get(key)).pipe(
        Option.orElse(() => Option.flatMap(identityKeyParts(key), familyOf)),
      ),
  };
};

const duplicates = (values: ReadonlyArray<string>) =>
  values.filter((value, index) => values.indexOf(value) !== index);

/** The faults of a table. A test fails when the table of the product has one. */
export const settingTableFaults = (registry: SettingRegistry): ReadonlyArray<string> => {
  const keys = registry.definitions.map((definition) => definition.key);
  const familyNames = registry.families.map((family) => `${family.family}.<identity>.${family.field}`);
  const shadowed = registry.definitions.filter((definition) =>
    Option.match(identityKeyParts(definition.key), {
      onNone: () => false,
      onSome: (parts) =>
        registry.families.some((family) => family.family === parts.family && family.field === parts.field),
    }),
  );
  const dotted = registry.families.filter(
    (family) => family.family.includes(".") || family.field.includes("."),
  );
  const commandsOutsideTheProjectFile = registry.definitions.filter(
    (definition) =>
      definition.projectFileValue === "offer-to-turn-on" &&
      definition.scopes.some((scope) => scope !== "ProjectInput"),
  );
  return [
    ...duplicates(keys).map((key) => `Two definitions have the key "${key}".`),
    ...duplicates(familyNames).map((name) => `Two families have the key form "${name}".`),
    ...shadowed.map((definition) => `The key "${definition.key}" is also a key of a family.`),
    ...dotted.map((family) => `The family "${family.family}" or its field "${family.field}" has a dot.`),
    ...commandsOutsideTheProjectFile.map(
      (definition) => `Only the Project file can hold "${definition.key}", because a person turns it on.`,
    ),
  ];
};
