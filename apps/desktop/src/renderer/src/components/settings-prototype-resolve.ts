// PROTOTYPE — throwaway (#1739).
import {
  definitionOf,
  expectedSettingValue,
  findDefinition,
  isValidSettingValue,
  type SettingDefinition,
  type SettingValue,
} from "./settings-prototype-definitions";

export interface SettingsFileParseError {
  readonly line: number;
  readonly message: string;
}

export interface SettingsFile {
  readonly entries: Readonly<Record<string, unknown>>;
  readonly parseError: SettingsFileParseError | null;
}

export interface SettingsFiles {
  readonly machine: SettingsFile;
  readonly projectFiles: Readonly<Record<string, SettingsFile | null>>;
  readonly projectValues: Readonly<Record<string, SettingsFile>>;
}

export type SettingsFileRef =
  | { readonly kind: "machine" }
  | { readonly kind: "projectFile"; readonly projectId: string }
  | { readonly kind: "project"; readonly projectId: string };

export type SettingSource = "project" | "projectFile" | "machine" | "default";

export interface SettingLayer {
  readonly source: SettingSource;
  readonly set: boolean;
  readonly value: SettingValue;
  readonly effective: boolean;
}

export type SettingsProblemKind = "parse" | "unknownKey" | "cannotHold" | "value";

export interface SettingsProblem {
  readonly id: string;
  readonly file: SettingsFileRef;
  readonly kind: SettingsProblemKind;
  readonly key: string | null;
  readonly line: number | null;
  readonly message: string;
}

export const emptySettingsFile: SettingsFile = { entries: {}, parseError: null };

export function readSettingsFile(files: SettingsFiles, ref: SettingsFileRef): SettingsFile | null {
  if (ref.kind === "machine") return files.machine;
  if (ref.kind === "projectFile") return files.projectFiles[ref.projectId] ?? null;
  return files.projectValues[ref.projectId] ?? emptySettingsFile;
}

export function replaceSettingsFile(files: SettingsFiles, ref: SettingsFileRef, file: SettingsFile): SettingsFiles {
  if (ref.kind === "machine") return { ...files, machine: file };
  if (ref.kind === "projectFile")
    return { ...files, projectFiles: { ...files.projectFiles, [ref.projectId]: file } };
  return { ...files, projectValues: { ...files.projectValues, [ref.projectId]: file } };
}

export const settingsFileRefId = (ref: SettingsFileRef) =>
  ref.kind === "machine" ? "machine" : `${ref.kind}:${ref.projectId}`;

export const writableFileRef = (projectId: string | null): SettingsFileRef =>
  projectId === null ? { kind: "machine" } : { kind: "project", projectId };

const fileCanHold: Record<SettingsFileRef["kind"], (definition: SettingDefinition) => boolean> = {
  machine: () => true,
  projectFile: (definition) => definition.projectCanOverride && !definition.projectFileCannotHold,
  project: (definition) => definition.projectCanOverride,
};

interface EntryCheck {
  readonly kind: SettingsProblemKind;
  readonly fails: (ref: SettingsFileRef, definition: SettingDefinition | undefined, raw: unknown) => boolean;
  readonly message: (definition: SettingDefinition | undefined, raw: unknown) => string;
}

const entryChecks: ReadonlyArray<EntryCheck> = [
  {
    kind: "unknownKey",
    fails: (_ref, definition) => definition === undefined,
    message: () => "Cogwork has no setting with this key. The key is ignored.",
  },
  {
    kind: "cannotHold",
    fails: (ref, definition) => definition !== undefined && !fileCanHold[ref.kind](definition),
    message: () => "This file cannot hold this setting. The key is ignored.",
  },
  {
    kind: "value",
    fails: (_ref, definition, raw) => definition !== undefined && !isValidSettingValue(definition, raw),
    message: (definition, raw) =>
      `${JSON.stringify(raw)} is not valid. Expected ${definition ? expectedSettingValue(definition) : ""}. The value is ignored.`,
  },
];

const failedEntryCheck = (ref: SettingsFileRef, key: string, raw: unknown) =>
  entryChecks.find((check) => check.fails(ref, findDefinition(key), raw));

export function fileProblems(files: SettingsFiles, ref: SettingsFileRef): ReadonlyArray<SettingsProblem> {
  const file = readSettingsFile(files, ref);
  if (file === null) return [];
  const fileId = settingsFileRefId(ref);
  const parseProblems: ReadonlyArray<SettingsProblem> = file.parseError
    ? [
        {
          id: `${fileId}:parse`,
          file: ref,
          kind: "parse",
          key: null,
          line: file.parseError.line,
          message: file.parseError.message,
        },
      ]
    : [];
  const entryProblems = Object.entries(file.entries).flatMap(([key, raw]) => {
    const check = failedEntryCheck(ref, key, raw);
    if (!check) return [];
    return [
      {
        id: `${fileId}:${key}`,
        file: ref,
        kind: check.kind,
        key,
        line: null,
        message: check.message(findDefinition(key), raw),
      } satisfies SettingsProblem,
    ];
  });
  return [...parseProblems, ...entryProblems];
}

export const levelFileRefs = (projectId: string | null): ReadonlyArray<SettingsFileRef> =>
  projectId === null
    ? [{ kind: "machine" }]
    : [{ kind: "project", projectId }, { kind: "projectFile", projectId }, { kind: "machine" }];

export const levelProblems = (files: SettingsFiles, projectId: string | null) =>
  levelFileRefs(projectId).flatMap((ref) => fileProblems(files, ref));

type UnrankedLayer = Omit<SettingLayer, "effective">;

function fileLayer(files: SettingsFiles, ref: SettingsFileRef, definition: SettingDefinition): UnrankedLayer {
  const raw = readSettingsFile(files, ref)?.entries[definition.key];
  const set = raw !== undefined && failedEntryCheck(ref, definition.key, raw) === undefined;
  return {
    source: ref.kind,
    set,
    value: set && isValidSettingValue(definition, raw) ? raw : definition.default,
  };
}

function projectLayers(
  files: SettingsFiles,
  definition: SettingDefinition,
  projectId: string | null,
): ReadonlyArray<UnrankedLayer> {
  if (projectId === null || !definition.projectCanOverride) return [];
  const appLayer = fileLayer(files, { kind: "project", projectId }, definition);
  const hasProjectFileLayer = !definition.projectFileCannotHold && files.projectFiles[projectId] != null;
  if (!hasProjectFileLayer) return [appLayer];
  return [appLayer, fileLayer(files, { kind: "projectFile", projectId }, definition)];
}

export interface ResolvedSetting {
  readonly definition: SettingDefinition;
  readonly value: SettingValue;
  readonly source: SettingSource;
  readonly chain: ReadonlyArray<SettingLayer>;
  readonly problems: ReadonlyArray<SettingsProblem>;
}

export function resolveSetting(files: SettingsFiles, key: string, projectId: string | null): ResolvedSetting {
  const definition = definitionOf(key);
  const layers: ReadonlyArray<UnrankedLayer> = [
    ...projectLayers(files, definition, projectId),
    fileLayer(files, { kind: "machine" }, definition),
    { source: "default", set: true, value: definition.default },
  ];
  const effectiveIndex = layers.findIndex((layer) => layer.set);
  const chain = layers.map((layer, index) => ({ ...layer, effective: index === effectiveIndex }));
  const effective = chain[effectiveIndex];
  return {
    definition,
    value: effective.value,
    source: effective.source,
    chain,
    problems: levelProblems(files, projectId).filter((problem) => problem.key === key),
  };
}

export interface ProjectOverride {
  readonly projectId: string;
  readonly source: "project" | "projectFile";
  readonly value: SettingValue;
}

export function projectOverridesOf(
  files: SettingsFiles,
  key: string,
  projectIds: ReadonlyArray<string>,
): ReadonlyArray<ProjectOverride> {
  return projectIds.flatMap((projectId) => {
    const resolved = resolveSetting(files, key, projectId);
    if (resolved.source !== "project" && resolved.source !== "projectFile") return [];
    return [{ projectId, source: resolved.source, value: resolved.value }];
  });
}

export function writeSetting(
  files: SettingsFiles,
  projectId: string | null,
  key: string,
  value: SettingValue,
): SettingsFiles {
  const ref = writableFileRef(projectId);
  const file = readSettingsFile(files, ref) ?? emptySettingsFile;
  if (file.parseError) return files;
  return replaceSettingsFile(files, ref, { ...file, entries: { ...file.entries, [key]: value } });
}

export function removeSetting(files: SettingsFiles, projectId: string | null, key: string): SettingsFiles {
  const ref = writableFileRef(projectId);
  const file = readSettingsFile(files, ref) ?? emptySettingsFile;
  if (file.parseError) return files;
  const entries = Object.fromEntries(Object.entries(file.entries).filter(([entryKey]) => entryKey !== key));
  return replaceSettingsFile(files, ref, { ...file, entries });
}

export const isSetInWritableFile = (files: SettingsFiles, projectId: string | null, key: string) =>
  readSettingsFile(files, writableFileRef(projectId))?.entries[key] !== undefined;

export const writableFileParseError = (files: SettingsFiles, projectId: string | null) =>
  readSettingsFile(files, writableFileRef(projectId))?.parseError ?? null;
