import {
  ConnectionSystem,
  ContentRevision,
  DeclaredVersion,
  FileContributionKind,
  type PluginContribution,
  type PluginMcpServer,
  pluginContributionId,
  PluginContributionLoad,
  ResourceSystem,
  TrimmedNonEmptyString,
} from "@cogwork/contracts";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SchemaGetter from "effect/SchemaGetter";

const CatalogEntry = Schema.Struct({
  pluginId: TrimmedNonEmptyString,
  name: TrimmedNonEmptyString,
  summary: TrimmedNonEmptyString,
  bundle: TrimmedNonEmptyString,
});
export type CatalogEntry = typeof CatalogEntry.Type;

const CatalogDocument = Schema.Struct({ plugins: Schema.Array(CatalogEntry) });

const ManifestContribution = Schema.Struct({
  kind: FileContributionKind,
  localName: TrimmedNonEmptyString,
  summary: TrimmedNonEmptyString,
  file: TrimmedNonEmptyString,
});
type ManifestContribution = typeof ManifestContribution.Type;

const OptionalTrimmedNonEmptyString = Schema.optionalKey(Schema.String).pipe(
  Schema.decodeTo(Schema.optionalKey(TrimmedNonEmptyString), {
    decode: SchemaGetter.transformOptional(Option.filter((value) => value.trim() !== "")),
    encode: SchemaGetter.passthrough(),
  }),
);

const PluginManifest = Schema.Struct({
  pluginId: TrimmedNonEmptyString,
  version: OptionalTrimmedNonEmptyString,
  provenance: TrimmedNonEmptyString,
  authRecipe: Schema.Unknown,
  requiredConnections: Schema.Array(ConnectionSystem),
  contributions: Schema.Array(ManifestContribution),
});
export type PluginManifest = typeof PluginManifest.Type;

const McpServerFile = Schema.Struct({
  endpoint: TrimmedNonEmptyString,
  secret: Schema.optionalKey(Schema.Struct({ env: TrimmedNonEmptyString })),
  tools: Schema.Struct({
    read: Schema.Array(TrimmedNonEmptyString),
    write: Schema.optionalKey(Schema.Array(TrimmedNonEmptyString)),
  }),
  reads: Schema.optionalKey(Schema.Array(ResourceSystem)),
});

export const decodeCatalog = Schema.decodeUnknownEffect(Schema.fromJsonString(CatalogDocument));
export const decodeManifest = Schema.decodeUnknownEffect(Schema.fromJsonString(PluginManifest));
export const decodeJson = Schema.decodeUnknownEffect(Schema.fromJsonString(Schema.Json));
export const decodeMcpServer = Schema.decodeUnknownEffect(McpServerFile, { onExcessProperty: "error" });
const bareEnvironmentInterpolation = /\$\{[A-Za-z_][A-Za-z0-9_]*\}/;

export const hasBareEnvironmentInterpolation = (value: Schema.Json): boolean => {
  if (Predicate.isString(value)) return bareEnvironmentInterpolation.test(value);
  if (Array.isArray(value)) return value.some(hasBareEnvironmentInterpolation);
  if (!Predicate.isObjectKeyword(value)) return false;
  return Object.values(value).some(hasBareEnvironmentInterpolation);
};

export const resolvedIdentity = (manifest: PluginManifest) =>
  `${manifest.pluginId}@${manifest.version ?? manifest.provenance}`;

export const provenanceStamp = (manifest: PluginManifest) =>
  manifest.version
    ? DeclaredVersion.make({ source: `plugin:${manifest.pluginId}`, version: manifest.version })
    : ContentRevision.make({ source: `plugin:${manifest.pluginId}`, revision: manifest.provenance });

export const uniqueContributionIds = (manifest: PluginManifest) => {
  const ids = manifest.contributions.map((entry) =>
    pluginContributionId(manifest.pluginId, entry.kind, entry.localName),
  );
  return new Set(ids).size === ids.length ? ids : null;
};

export const loadedContribution = (
  pluginId: string,
  pointer: ManifestContribution,
  file: string,
  mcpServer?: PluginMcpServer,
): PluginContribution => ({
  id: pluginContributionId(pluginId, pointer.kind, pointer.localName),
  authority: `plugin:${pluginId}`,
  kind: pointer.kind,
  localName: pointer.localName,
  summary: pointer.summary,
  file,
  load: PluginContributionLoad.cases.Loaded.make(mcpServer ? { mcpServer } : {}),
});

export const failedContribution = (
  pluginId: string,
  pointer: ManifestContribution,
  file: string,
  reason: string,
): PluginContribution => ({
  id: pluginContributionId(pluginId, pointer.kind, pointer.localName),
  authority: `plugin:${pluginId}`,
  kind: pointer.kind,
  localName: pointer.localName,
  summary: pointer.summary,
  file,
  load: PluginContributionLoad.cases.Failed.make({ reason }),
});
