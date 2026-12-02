import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { HarnessName, TrimmedNonEmptyString } from "./base-schemas";
import { ModelOptionSelections, RunPlanPolicyProfile } from "./settings";

export class HarnessEnablement extends Schema.Class<HarnessEnablement, { readonly brand: unique symbol }>(
  "HarnessEnablement",
)({
  harness: HarnessName,
  enabled: Schema.Boolean,
}) {}

export const harnessEnabled = (settings: ReadonlyArray<HarnessEnablement>, harness: HarnessName) =>
  settings.find((setting) => setting.harness === harness)?.enabled ?? true;

export class HarnessNotRegistered extends Schema.TaggedError<
  HarnessNotRegistered,
  { readonly brand: unique symbol }
>()("HarnessNotRegistered", {
  harness: HarnessName,
}) {}

/** Cogwork never runs this: the credential is harness-owned, so a person runs it themselves. */
export class HarnessSignIn extends Schema.Class<HarnessSignIn, { readonly brand: unique symbol }>(
  "HarnessSignIn",
)({
  command: TrimmedNonEmptyString,
}) {}

/** Folded in the engine, so no client re-derives it from the four axes readiness observes. */
export const HarnessState = Schema.TaggedUnion({
  Ready: {},
  NotInstalled: { diagnostic: TrimmedNonEmptyString },
  UnsupportedVersion: { requirement: Schema.NullOr(TrimmedNonEmptyString) },
  NotSignedIn: { signIn: Schema.NullOr(HarnessSignIn) },
  /** Installed, supported and signed in, and still cannot run. */
  Unavailable: { diagnostic: TrimmedNonEmptyString },
  /** The probe could not reach a conclusion. */
  Unknown: { diagnostic: TrimmedNonEmptyString },
});
export type HarnessState = typeof HarnessState.Type;

const HarnessModelOptionValue = Schema.Struct({
  value: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString,
});

interface SelectOptionCandidate {
  readonly values: ReadonlyArray<{ readonly value: string }>;
  readonly defaultValue: string;
}

const isUnique = (values: ReadonlyArray<unknown>) => new Set(values).size === values.length;

const hasUniqueValuesWithDefault = (descriptor: SelectOptionCandidate) => {
  const values = descriptor.values.map(({ value }) => value);
  return values.length > 0 && isUnique(values) && values.includes(descriptor.defaultValue);
};

const validSelectOption = Schema.makeFilter((descriptor: SelectOptionCandidate) =>
  hasUniqueValuesWithDefault(descriptor) ? undefined : "Expected unique values containing the default value",
);

export const HarnessModelOptionDescriptor = Schema.Union([
  Schema.Struct({
    type: Schema.Literal("select"),
    id: TrimmedNonEmptyString,
    label: TrimmedNonEmptyString,
    values: Schema.Array(HarnessModelOptionValue),
    defaultValue: TrimmedNonEmptyString,
  }).check(validSelectOption),
  Schema.Struct({
    type: Schema.Literal("boolean"),
    id: TrimmedNonEmptyString,
    label: TrimmedNonEmptyString,
    defaultValue: Schema.Boolean,
  }),
]).pipe(Schema.toTaggedUnion("type"));
export type HarnessModelOptionDescriptor = typeof HarnessModelOptionDescriptor.Type;

export const harnessModelOptionAccepts = (
  descriptor: HarnessModelOptionDescriptor,
  value: string | boolean | undefined,
) =>
  HarnessModelOptionDescriptor.match(descriptor, {
    boolean: () => Predicate.isBoolean(value),
    select: ({ values }) => {
      const isAllowedSelectValue =
        Predicate.isString(value) && values.some((choice) => choice.value === value);
      return isAllowedSelectValue;
    },
  });

const HarnessCatalogModelFields = {
  value: TrimmedNonEmptyString,
  label: TrimmedNonEmptyString,
  options: Schema.optionalKey(Schema.Array(HarnessModelOptionDescriptor)),
};

const HarnessRawModelSelection = Schema.Struct({
  model: TrimmedNonEmptyString,
  options: ModelOptionSelections,
});

export class HarnessCatalogChoice extends Schema.Class<
  HarnessCatalogChoice,
  { readonly brand: unique symbol }
>("HarnessCatalogChoice")({
  ...HarnessCatalogModelFields,
  default: Schema.optionalKey(Schema.Boolean),
}) {}

export const selectedHarnessCatalogModel = (
  models: ReadonlyArray<HarnessCatalogChoice>,
  selected: string | null,
) =>
  selected
    ? models.find(({ value }) => value === selected)
    : (models.find(({ default: isDefault }) => isDefault) ?? models[0]);

const descriptorAccepts = (descriptor: HarnessModelOptionDescriptor | undefined, value: string | boolean) =>
  descriptor !== undefined && harnessModelOptionAccepts(descriptor, value);

export const unsupportedHarnessModelOption = (
  model: HarnessCatalogChoice | undefined,
  options: ModelOptionSelections,
) =>
  Object.entries(options).find(
    ([id, value]) =>
      !descriptorAccepts(
        model?.options?.find((candidate) => candidate.id === id),
        value,
      ),
  );

export class HarnessManagedCatalogModel extends Schema.Class<
  HarnessManagedCatalogModel,
  { readonly brand: unique symbol }
>("HarnessManagedCatalogModel")({
  ...HarnessCatalogModelFields,
  default: Schema.Boolean,
}) {}

interface ManagedCatalogCandidate {
  readonly models: ReadonlyArray<{
    readonly value: string;
    readonly default: boolean;
    readonly options?: ReadonlyArray<HarnessModelOptionDescriptor>;
  }>;
  readonly rawModelIds: ReadonlyArray<string>;
  readonly rawModelSelections: Readonly<
    Record<string, { readonly model: string; readonly options: Readonly<Record<string, string | boolean>> }>
  >;
}

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

type RawModelSelection = ManagedCatalogCandidate["rawModelSelections"][string];

const selectionMatchesDescriptors = (
  selection: RawModelSelection,
  descriptors: ReadonlyArray<HarnessModelOptionDescriptor>,
) =>
  Object.keys(selection.options).length === descriptors.length &&
  descriptors.every(
    (descriptor) =>
      Object.hasOwn(selection.options, descriptor.id) &&
      harnessModelOptionAccepts(descriptor, selection.options[descriptor.id]),
  );

const isValidManagedCatalog = (catalog: ManagedCatalogCandidate) => {
  const modelsById = new Map(catalog.models.map((model) => [model.value, model]));
  const descriptorsOf = (selection: RawModelSelection) => modelsById.get(selection.model)?.options ?? [];
  const selections = Object.values(catalog.rawModelSelections);
  const hasUniqueModels = isUnique(catalog.models.map(({ value }) => value));
  const hasOneDefault = catalog.models.filter(({ default: isDefault }) => isDefault).length === 1;
  const hasUniqueOptionIds = catalog.models.every(({ options = [] }) =>
    isUnique(options.map(({ id }) => id)),
  );
  const hasUniqueRawIds = isUnique(catalog.rawModelIds);
  const optionOracleIds = Object.keys(catalog.rawModelSelections);
  const hasCompleteOptionOracle =
    optionOracleIds.length === catalog.rawModelIds.length &&
    optionOracleIds.every((id) => catalog.rawModelIds.includes(id));
  const hasValidSelections = selections.every(
    (selection) =>
      modelsById.has(selection.model) && selectionMatchesDescriptors(selection, descriptorsOf(selection)),
  );
  const selectionFingerprints = selections.map((selection) =>
    Option.getOrElse(
      encodeJson([selection.model, descriptorsOf(selection).map(({ id }) => selection.options[id])]),
      () => "",
    ),
  );
  const hasUniqueSelections = isUnique(selectionFingerprints);
  return (
    hasUniqueModels &&
    hasOneDefault &&
    hasUniqueOptionIds &&
    hasUniqueRawIds &&
    hasCompleteOptionOracle &&
    hasValidSelections &&
    hasUniqueSelections
  );
};

const validManagedCatalog = Schema.makeFilter((catalog: ManagedCatalogCandidate) =>
  isValidManagedCatalog(catalog)
    ? undefined
    : "Expected unique ids, valid raw model selections, and exactly one default model",
);

export class HarnessManagedCatalog extends Schema.Class<
  HarnessManagedCatalog,
  { readonly brand: unique symbol }
>("HarnessManagedCatalog")(
  Schema.Struct({
    models: Schema.Array(HarnessManagedCatalogModel),
    generatedAgainst: TrimmedNonEmptyString,
    rawModelIds: Schema.Array(TrimmedNonEmptyString),
    rawModelSelections: Schema.Record(TrimmedNonEmptyString, HarnessRawModelSelection),
  }).check(validManagedCatalog),
) {}

export class HarnessOptionCatalog extends Schema.Class<
  HarnessOptionCatalog,
  { readonly brand: unique symbol }
>("HarnessOptionCatalog")({
  models: Schema.Array(HarnessCatalogChoice),
  generatedAgainst: Schema.optionalKey(TrimmedNonEmptyString),
  rawModelIds: Schema.optionalKey(Schema.Array(TrimmedNonEmptyString)),
  rawModelSelections: Schema.optionalKey(Schema.Record(TrimmedNonEmptyString, HarnessRawModelSelection)),
  policyProfiles: Schema.Array(RunPlanPolicyProfile),
  provenance: Schema.Struct({ source: Schema.Literal("managed") }),
}) {}

export class HarnessCatalog extends Schema.Class<HarnessCatalog, { readonly brand: unique symbol }>(
  "HarnessCatalog",
)({
  harness: HarnessName,
  catalog: HarnessOptionCatalog,
}) {}

export class HarnessReadinessItem extends Schema.Class<
  HarnessReadinessItem,
  { readonly brand: unique symbol }
>("HarnessReadinessItem")({
  harness: HarnessName,
  enabled: Schema.Boolean.pipe(
    Schema.withConstructorDefault(Effect.succeed(true)),
    Schema.withDecodingDefaultKey(Effect.succeed(true)),
  ),
  /** As the Harness reported it, so a non-semver release tag survives. */
  version: Schema.NullOr(TrimmedNonEmptyString),
  state: HarnessState,
  diagnostics: Schema.Array(TrimmedNonEmptyString).pipe(
    Schema.withConstructorDefault(Effect.succeed([])),
    Schema.withDecodingDefaultKey(Effect.succeed([])),
  ),
}) {}

export class HarnessReadiness extends Schema.Class<HarnessReadiness, { readonly brand: unique symbol }>(
  "HarnessReadiness",
)({
  harnesses: Schema.Array(HarnessReadinessItem),
  checkedAtMillis: Schema.Natural,
}) {}
