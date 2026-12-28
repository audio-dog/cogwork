import * as Option from "effect/Option";
import * as Record from "effect/Record";
import * as Schema from "effect/Schema";

import { WorkspaceId } from "../base-schemas";
import type { SettingsLayers } from "./resolve";

export const SettingsFile = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("machine") }),
  Schema.Struct({ kind: Schema.Literal("keybindings") }),
  Schema.Struct({ kind: Schema.Literal("project"), projectId: WorkspaceId }),
  Schema.Struct({ kind: Schema.Literal("projectFile"), projectId: WorkspaceId }),
]).pipe(Schema.toTaggedUnion("kind"));
export type SettingsFile = typeof SettingsFile.Type;

export const settingsFileShortPath = (file: SettingsFile) =>
  SettingsFile.match(file, {
    machine: () => "settings.jsonc",
    keybindings: () => "keybindings.jsonc",
    project: ({ projectId }) => `projects/${projectId}/settings.jsonc`,
    projectFile: () => ".cogwork/settings.jsonc",
  });

const SettingsFileLine = Schema.NullOr(Schema.Int);

export const SettingsFileProblem = Schema.Struct({
  kind: Schema.Literals(["UnknownKey", "ScopeNotPermitted", "ValueNotValid"]),
  file: Schema.Literals(["machine", "projectFile", "project"]),
  key: Schema.String,
  message: Schema.String,
  line: SettingsFileLine,
});
export type SettingsFileProblem = typeof SettingsFileProblem.Type;

export const SettingsFileFault = Schema.Union([
  Schema.Struct({ kind: Schema.Literal("NotParsed"), line: SettingsFileLine, message: Schema.String }),
  Schema.Struct({ kind: Schema.Literal("NotReadable") }),
]).pipe(Schema.toTaggedUnion("kind"));
export type SettingsFileFault = typeof SettingsFileFault.Type;

const stateOfFile = <Values extends Schema.Top>(values: Values) =>
  Schema.Struct({
    path: Schema.String,
    exists: Schema.Boolean,
    values,
    problems: Schema.Array(SettingsFileProblem),
    fault: Schema.NullOr(SettingsFileFault),
    watchFailed: Schema.Boolean,
  });

export const SettingsFileState = stateOfFile(Schema.Record(Schema.String, Schema.Json));
export type SettingsFileState = typeof SettingsFileState.Type;

export const KeybindingsFileState = stateOfFile(Schema.Array(Schema.Json));
export type KeybindingsFileState = typeof KeybindingsFileState.Type;

export const SettingsState = Schema.Struct({
  machine: SettingsFileState,
  keybindings: KeybindingsFileState,
  projects: Schema.Record(
    WorkspaceId,
    Schema.Struct({ project: SettingsFileState, projectFile: SettingsFileState }),
  ),
});
export type SettingsState = typeof SettingsState.Type;

export const layersOf = ({ machine, projects }: SettingsState, projectId?: WorkspaceId): SettingsLayers => ({
  machine: machine.values,
  project: Option.fromUndefinedOr(projectId).pipe(
    Option.flatMap((id) => Record.get(projects, id)),
    Option.map(({ project, projectFile }) => ({ project: project.values, projectFile: projectFile.values })),
    Option.getOrNull,
  ),
});
