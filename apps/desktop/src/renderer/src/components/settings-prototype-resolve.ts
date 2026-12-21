// PROTOTYPE — throwaway (#1739).
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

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
  readonly entries: Readonly<Record<string, SettingValue>>;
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

interface SettingLayer {
  readonly source: SettingSource;
  readonly set: boolean;
  readonly value: SettingValue;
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

export function replaceSettingsFile(
  files: SettingsFiles,
  ref: SettingsFileRef,
  file: SettingsFile,
): SettingsFiles {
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
  readonly fails: (
    ref: SettingsFileRef,
    definition: SettingDefinition | undefined,
    raw: SettingValue,
  ) => boolean;
  readonly message: (definition: SettingDefinition | undefined, raw: SettingValue) => string;
}

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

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
      `${Option.getOrElse(encodeJson(raw), () => "")} is not valid. Expected ${definition ? expectedSettingValue(definition) : ""}. The value is ignored.`,
  },
];

const failedEntryCheck = (ref: SettingsFileRef, key: string, raw: SettingValue) =>
  entryChecks.find((check) => check.fails(ref, findDefinition(key), raw));

function entryProblems(ref: SettingsFileRef, key: string, raw: SettingValue) {
  const check = failedEntryCheck(ref, key, raw);
  if (!check) return [];
  return [
    {
      id: `${settingsFileRefId(ref)}:${key}`,
      file: ref,
      kind: check.kind,
      key,
      line: null,
      message: check.message(findDefinition(key), raw),
    } satisfies SettingsProblem,
  ];
}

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
  return [
    ...parseProblems,
    ...Object.entries(file.entries).flatMap(([key, raw]) => entryProblems(ref, key, raw)),
  ];
}

export const levelFileRefs = (projectId: string | null): ReadonlyArray<SettingsFileRef> =>
  projectId === null
    ? [{ kind: "machine" }]
    : [{ kind: "project", projectId }, { kind: "projectFile", projectId }, { kind: "machine" }];

export const levelProblems = (files: SettingsFiles, projectId: string | null) =>
  levelFileRefs(projectId).flatMap((ref) => fileProblems(files, ref));

function fileLayer(files: SettingsFiles, ref: SettingsFileRef, definition: SettingDefinition): SettingLayer {
  const raw = readSettingsFile(files, ref)?.entries[definition.key];
  const set = raw !== undefined && failedEntryCheck(ref, definition.key, raw) === undefined;
  return {
    source: ref.kind,
    set,
    value: set ? raw : definition.default,
  };
}

function projectLayers(
  files: SettingsFiles,
  definition: SettingDefinition,
  projectId: string | null,
): ReadonlyArray<SettingLayer> {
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
  readonly problems: ReadonlyArray<SettingsProblem>;
}

export function resolveSetting(files: SettingsFiles, key: string, projectId: string | null): ResolvedSetting {
  const definition = definitionOf(key);
  const defaultLayer: SettingLayer = { source: "default", set: true, value: definition.default };
  const fileLayers = [
    ...projectLayers(files, definition, projectId),
    fileLayer(files, { kind: "machine" }, definition),
  ];
  const effective = fileLayers.find((layer) => layer.set) ?? defaultLayer;
  return {
    definition,
    value: effective.value,
    source: effective.source,
    problems: levelProblems(files, projectId).filter((problem) => problem.key === key),
  };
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
