import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import type { JsoncFault } from "./jsonc-text";
import type { KeybindingRule } from "./keybinding-rule";
import type { SettingProblem, SettingsLayers, SettingValues, TurnedOnCommand } from "./setting-resolution";

export const ProjectId = Schema.NonEmptyString.pipe(Schema.brand("ProjectId"));
export type ProjectId = typeof ProjectId.Type;

/** What Cogwork has of one Settings file: the values that apply, the fault of the file, and each problem of a key. */
export interface SettingsFile {
  readonly values: SettingValues;
  readonly fault: Option.Option<JsoncFault>;
  readonly problems: ReadonlyArray<SettingProblem>;
}

export interface ProjectSettingsFiles {
  readonly projectFile: SettingsFile;
  readonly project: SettingsFile;
  readonly turnedOn: ReadonlyArray<TurnedOnCommand>;
}

export interface KeybindingsFile {
  readonly rules: ReadonlyArray<KeybindingRule>;
  readonly fault: Option.Option<JsoncFault>;
  /** The positions of the rules that are not valid. Cogwork ignores them and does not delete them. */
  readonly ignored: ReadonlyArray<number>;
}

/**
 * All that a read of a setting needs. The daemon holds it and sends it to the window, and the two
 * give the value of a setting with the same function: `resolveSetting(definition, layersOf(...))`.
 */
export interface SettingsSnapshot {
  readonly machine: SettingsFile;
  readonly keybindings: KeybindingsFile;
  readonly projects: ReadonlyMap<ProjectId, ProjectSettingsFiles>;
}

export const emptySettingsFile: SettingsFile = { values: {}, fault: Option.none(), problems: [] };

export const emptyProjectSettingsFiles: ProjectSettingsFiles = {
  projectFile: emptySettingsFile,
  project: emptySettingsFile,
  turnedOn: [],
};

export const layersOf = (snapshot: SettingsSnapshot, project: Option.Option<ProjectId>): SettingsLayers => ({
  machine: snapshot.machine.values,
  project: project.pipe(
    Option.flatMapNullishOr((id) => snapshot.projects.get(id)),
    Option.map((files) => ({
      projectFile: files.projectFile.values,
      project: files.project.values,
      turnedOn: files.turnedOn,
    })),
  ),
});
