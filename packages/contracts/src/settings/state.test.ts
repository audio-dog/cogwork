import { assert, describe, it } from "@effect/vitest";
import * as Schema from "effect/Schema";

import { WorkspaceId } from "../base-schemas";
import type { SettingValues } from "./resolve";
import { layersOf, SettingsFileProblem, settingsFileShortPath, type SettingsState } from "./state";

const projectId = WorkspaceId.make("docs");

const fileWith = <Values>(values: Values) => ({
  path: "/data/a-file.jsonc",
  exists: true,
  values,
  problems: [],
  fault: null,
  watchFailed: false,
});

const machine: SettingValues = { "chat.sendShortcut": "enter" };
const project: SettingValues = { "worktrees.submodules": "none" };
const projectFile: SettingValues = { "worktrees.submodules": "recursive" };

const state: SettingsState = {
  machine: fileWith(machine),
  keybindings: fileWith([{ key: "mod+k", command: "palette.open" }]),
  projects: { [projectId]: { project: fileWith(project), projectFile: fileWith(projectFile) } },
};

describe("layersOf", () => {
  it.each([
    { name: "the machine", id: undefined, layers: { machine, project: null } },
    { name: "one Project", id: projectId, layers: { machine, project: { project, projectFile } } },
    {
      name: "an id that the state does not have, and that each object inherits",
      id: WorkspaceId.make("constructor"),
      layers: { machine, project: null },
    },
  ])("gives the layers for $name", ({ id, layers }) => {
    assert.deepStrictEqual(layersOf(state, id), layers);
  });
});

describe("settingsFileShortPath", () => {
  it.each([
    { file: { kind: "machine" }, shortPath: "settings.jsonc" },
    { file: { kind: "keybindings" }, shortPath: "keybindings.jsonc" },
    { file: { kind: "project", projectId }, shortPath: "projects/docs/settings.jsonc" },
    { file: { kind: "projectFile", projectId }, shortPath: ".cogwork/settings.jsonc" },
  ] as const)("gives $shortPath for the kind $file.kind", ({ file, shortPath }) => {
    assert.strictEqual(settingsFileShortPath(file), shortPath);
  });
});

describe("the line of a problem", () => {
  it.each([
    { name: "a number", line: 3, accepted: true },
    { name: "null", line: null, accepted: true },
    { name: "a text", line: "3", accepted: false },
  ])("can be a number or null: $name", ({ line, accepted }) => {
    const problem = { kind: "UnknownKey", file: "machine", key: "a", message: "A message.", line };
    assert.strictEqual(Schema.is(SettingsFileProblem)(problem), accepted);
  });
});
