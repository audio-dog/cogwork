import * as Arr from "effect/Array";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

export type SettingDefinitionScope =
  | "SettingsProfile"
  | "RuntimeHost"
  | "ProjectInput"
  | "PrivateProjectOverlay";

export type SettingsPageId =
  | "general"
  | "appearance"
  | "chat"
  | "diffs"
  | "keybindings"
  | "harnesses"
  | "tools"
  | "threads"
  | "workflows"
  | "plugins"
  | "connections"
  | "projects"
  | "source-control"
  | "worktrees"
  | "about"
  | "archive";

export interface SettingOption {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
  readonly icon?: string;
}

export type SettingControl =
  | { readonly kind: "switch" }
  | {
      readonly kind: "select";
      readonly options: ReadonlyArray<SettingOption>;
      readonly triggerClassName?: string;
    }
  | {
      readonly kind: "number";
      readonly unit: string;
      readonly minimum: number;
      readonly maximum: number;
      readonly valueWhenTurnedOn?: number;
    }
  | { readonly kind: "text"; readonly placeholder?: string };

interface SettingFields<A, Offer> {
  readonly schema: Schema.Codec<A, unknown>;
  readonly default: NoInfer<A>;
  readonly scopes: Arr.NonEmptyReadonlyArray<SettingDefinitionScope>;
  readonly description: string;
  readonly descriptionByValue?: Readonly<Record<string, string>>;
  readonly statusByValue?: Readonly<Record<string, string>>;
  readonly ariaLabel?: string;
  readonly page?: SettingsPageId;
  readonly section?: string;
  readonly searchTerms?: string;
  readonly searchTargetId?: string;
  readonly control?: SettingControl;
  readonly expected?: string;
  readonly projectFileOffer?: Schema.Codec<Offer, unknown>;
}

interface SettingMarks {
  readonly fileOnly: boolean;
  readonly toolCanChange: boolean;
}

export interface SettingDefinition<A, Offer = unknown> extends SettingFields<A, Offer>, SettingMarks {
  readonly key: string;
  readonly title: string;
}

interface SettingOptions<A, Offer> extends SettingFields<A, Offer>, Partial<SettingMarks> {
  readonly key: string;
  readonly title: string;
}

export const defineSetting = <A, Offer = never>(
  options: SettingOptions<A, Offer>,
): SettingDefinition<A, Offer> => ({
  ...options,
  fileOnly: options.fileOnly ?? false,
  toolCanChange: options.toolCanChange ?? true,
});

export interface SettingFamily<A, Offer = unknown> {
  readonly family: string;
  readonly field: string;
  readonly anyIdentity: boolean;
  readonly of: (identity: string, name: string) => SettingDefinition<A, Offer>;
}

interface SettingFamilyOptions<A, Offer> extends SettingFields<A, Offer>, Partial<SettingMarks> {
  readonly family: string;
  readonly field: string;
  readonly title: (name: string) => string;
  readonly anyIdentity?: boolean;
}

export const defineSettingFamily = <A, Offer = never>({
  family,
  field,
  title,
  anyIdentity = false,
  ...fields
}: SettingFamilyOptions<A, Offer>): SettingFamily<A, Offer> => ({
  family,
  field,
  anyIdentity,
  of: (identity, name) =>
    defineSetting({ ...fields, key: `${family}.${identity}.${field}`, title: title(name) }),
});

export const settingDefinitions: ReadonlyArray<SettingDefinition<unknown>> = [];

export const settingFamilies: ReadonlyArray<SettingFamily<unknown>> = [];

const identityKeyParts = (key: string) => {
  const firstDot = key.indexOf(".");
  const lastDot = key.lastIndexOf(".");
  if (lastDot <= firstDot + 1) return Option.none();
  return Option.some({
    family: key.slice(0, firstDot),
    identity: key.slice(firstDot + 1, lastDot),
    field: key.slice(lastDot + 1),
  });
};

const familyMemberOf = (key: string, families: ReadonlyArray<SettingFamily<unknown>>) =>
  Option.flatMap(identityKeyParts(key), ({ family, identity, field }) =>
    Arr.findFirst(families, (candidate) => candidate.family === family && candidate.field === field).pipe(
      Option.map((found) => ({ family: found, identity })),
    ),
  );

const anyIdentityDefinitionOf = (key: string, families: ReadonlyArray<SettingFamily<unknown>>) =>
  familyMemberOf(key, families).pipe(
    Option.filter(({ family }) => family.anyIdentity),
    Option.map(({ family, identity }) => family.of(identity, identity)),
  );

export const settingDefinitionOf = (
  key: string,
  definitions: ReadonlyArray<SettingDefinition<unknown>>,
  families: ReadonlyArray<SettingFamily<unknown>> = settingFamilies,
) =>
  Arr.findFirst(definitions, (definition) => definition.key === key).pipe(
    Option.orElse(() => anyIdentityDefinitionOf(key, families)),
  );

const repeated = (values: ReadonlyArray<string>) =>
  Arr.dedupe(values.filter((value, index) => values.indexOf(value) !== index));

const definitionFaults = ({
  key,
  schema,
  default: defaultValue,
  control,
  expected,
}: SettingDefinition<unknown>) => {
  const options = control?.kind === "select" ? control.options : [];
  const refusedOptions = options.filter(({ value }) => Option.isNone(Schema.decodeOption(schema)(value)));
  return [
    ...(Schema.is(schema)(defaultValue) ? [] : [`The schema of "${key}" refuses its default.`]),
    ...refusedOptions.map(({ value }) => `The schema of "${key}" refuses its option "${value}".`),
    ...(control || expected ? [] : [`The definition "${key}" has no control and no expected text.`]),
  ];
};

export const settingTableFaults = (
  definitions: ReadonlyArray<SettingDefinition<unknown>>,
  families: ReadonlyArray<SettingFamily<unknown>>,
) => {
  const exampleMembers = families.map((family) => family.of("<identity>", "<name>"));
  return [
    ...repeated(definitions.map(({ key }) => key)).map(
      (key) => `More than one definition has the key "${key}".`,
    ),
    ...repeated(exampleMembers.map(({ key }) => key)).map(
      (key) => `More than one family has the key form "${key}".`,
    ),
    ...families.flatMap(({ family, field }) =>
      `${family}${field}`.includes(".") ? [`The family "${family}" or its field "${field}" has a dot.`] : [],
    ),
    ...definitions.flatMap(({ key }) =>
      Option.isSome(familyMemberOf(key, families)) ? [`The key "${key}" is also a key of a family.`] : [],
    ),
    ...[...definitions, ...exampleMembers].flatMap(definitionFaults),
  ];
};
