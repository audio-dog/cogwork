import { assert, describe, expectTypeOf, it } from "@effect/vitest";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { defineSetting, defineSettingFamily, type SettingControl } from "./definitions";
import {
  expectedSettingValue,
  resolveSetting,
  settingsFileProblems,
  type SettingsLayers,
  type SettingValues,
} from "./resolve";

const submodules = defineSetting({
  key: "worktrees.submodules",
  schema: Schema.Literals(["recursive", "top-level", "none"]),
  default: "recursive",
  scopes: ["SettingsProfile", "ProjectInput", "PrivateProjectOverlay"],
  title: "Submodules",
  description: "The submodules of a new worktree.",
  control: {
    kind: "select",
    options: [
      { value: "recursive", label: "Recursive" },
      { value: "top-level", label: "Top level" },
      { value: "none", label: "None" },
    ],
  },
});

const sendShortcut = defineSetting({
  key: "chat.sendShortcut",
  schema: Schema.Literals(["enter", "mod+enter"]),
  default: "enter",
  scopes: ["SettingsProfile"],
  title: "Send shortcut",
  description: "The key that sends a message.",
  expected: "a shortcut",
});

const gitBinaryPath = defineSetting({
  key: "git.binaryPath",
  schema: Schema.NullOr(Schema.NonEmptyString),
  default: null,
  scopes: ["RuntimeHost"],
  title: "Path of git",
  description: "The path of the git program.",
  expected: "null or a path",
});

const fontSize = defineSetting({
  key: "appearance.fontSize",
  schema: Schema.Int.check(Schema.isBetween({ minimum: 10, maximum: 20 })),
  default: 14,
  scopes: ["SettingsProfile"],
  title: "Font size",
  description: "The size of the text.",
  control: { kind: "number", unit: "px", minimum: 10, maximum: 20 },
});

const Action = Schema.Struct({ name: Schema.NonEmptyString, command: Schema.NonEmptyString });
type Action = typeof Action.Type;

const projectActions = defineSetting({
  key: "project.actions",
  schema: Schema.Array(Action),
  default: [],
  scopes: ["SettingsProfile", "ProjectInput", "PrivateProjectOverlay"],
  title: "Project actions",
  description: "The named shell commands of a Project.",
  expected: "a list of up to 50 actions",
  projectFileOffer: Schema.Array(Action).check(Schema.isMaxLength(2)),
});

const mcpServerEnabled = defineSettingFamily({
  family: "mcpServer",
  field: "enabled",
  schema: Schema.Boolean,
  default: true,
  scopes: ["SettingsProfile", "PrivateProjectOverlay"],
  title: (name) => `Use the MCP server ${name}`,
  description: "A thread gets the tools of this MCP server.",
  control: { kind: "switch" },
});

const repositoryIgnored = defineSettingFamily({
  family: "repository",
  field: "ignored",
  schema: Schema.Boolean,
  default: false,
  scopes: ["ProjectInput", "PrivateProjectOverlay"],
  title: (path) => `Ignore the Repository ${path}`,
  description: "Cogwork does not show this Repository.",
  control: { kind: "switch" },
});

const definitions = [submodules, sendShortcut, gitBinaryPath, fontSize, projectActions];

const machineOnly = (machine: SettingValues): SettingsLayers => ({ machine, project: null });

const withProject = ({
  machine = {},
  projectFile = {},
  project = {},
}: {
  readonly machine?: SettingValues;
  readonly projectFile?: SettingValues;
  readonly project?: SettingValues;
}): SettingsLayers => ({ machine, project: { projectFile, project } });

const setup: Action = { name: "Setup", command: "pnpm install" };
const check: Action = { name: "Check", command: "pnpm test" };

describe("the value of a setting and its source", () => {
  const key = submodules.key;

  it.each([
    { source: "default", value: "recursive", layers: withProject({}) },
    { source: "machine", value: "none", layers: withProject({ machine: { [key]: "none" } }) },
    {
      source: "projectFile",
      value: "top-level",
      layers: withProject({ machine: { [key]: "none" }, projectFile: { [key]: "top-level" } }),
    },
    {
      source: "project",
      value: "recursive",
      layers: withProject({
        machine: { [key]: "none" },
        projectFile: { [key]: "top-level" },
        project: { [key]: "recursive" },
      }),
    },
  ] as const)("[SET-03, SET-20, MA-1124] comes from the $source source", ({ source, value, layers }) => {
    assert.deepStrictEqual(resolveSetting(submodules, layers), {
      value,
      source,
      offered: Option.none(),
      problems: [],
    });
  });

  it("[SET-04] is the full value of the higher source, with no part of a lower one", () => {
    const layouts = defineSetting({
      key: "threads.rowLayout",
      schema: Schema.Struct({
        badge: Schema.optionalKey(Schema.Boolean),
        items: Schema.Array(Schema.String),
      }),
      default: { items: [] },
      scopes: ["SettingsProfile", "PrivateProjectOverlay"],
      title: "Layout",
      description: "An example.",
      expected: "a layout",
    });
    const { value } = resolveSetting(
      layouts,
      withProject({
        machine: { [layouts.key]: { badge: true, items: ["branch"] } },
        project: { [layouts.key]: { items: ["age"] } },
      }),
    );

    assert.deepStrictEqual(value, { items: ["age"] });
  });

  it("[SET-06] is the value of the machine for a thread with no Project, and of the Project for one with it", () => {
    const enabled = mcpServerEnabled.of("tools", "Tools");
    const machine = { [enabled.key]: false };
    const project = { [enabled.key]: true };

    const alone = resolveSetting(enabled, machineOnly(machine));
    const inProject = resolveSetting(enabled, withProject({ machine, project }));

    assert.deepStrictEqual([alone.value, alone.source], [false, "machine"]);
    assert.deepStrictEqual([inProject.value, inProject.source], [true, "project"]);
  });

  it("[SF-01] comes from a key whose identity is a path with dots", () => {
    const ignored = repositoryIgnored.of("vendor/big.v2", "big.v2");
    const { value, source } = resolveSetting(
      ignored,
      withProject({ projectFile: { "repository.vendor/big.v2.ignored": true } }),
    );

    assert.deepStrictEqual([value, source], [true, "projectFile"]);
  });

  it("is a null that a person set, and not the default", () => {
    const limit = defineSetting({
      key: "worktrees.cleanup.afterDays",
      schema: Schema.NullOr(Schema.Int),
      default: 30,
      scopes: ["SettingsProfile"],
      title: "Clean up",
      description: "An example.",
      control: { kind: "number", unit: "days", minimum: 1, maximum: 90, valueWhenTurnedOn: 30 },
    });
    const { value, source } = resolveSetting(limit, machineOnly({ [limit.key]: null }));

    assert.deepStrictEqual([value, source], [null, "machine"]);
  });

  it("[MA-1116] has the type of the definition", () => {
    const layers = machineOnly({});

    expectTypeOf(resolveSetting(submodules, layers).value).toEqualTypeOf<
      "recursive" | "top-level" | "none"
    >();
    expectTypeOf(resolveSetting(fontSize, layers).value).toEqualTypeOf<number>();
    expectTypeOf(resolveSetting(projectActions, layers).value).toEqualTypeOf<ReadonlyArray<Action>>();
    expectTypeOf(resolveSetting(projectActions, layers).offered).toEqualTypeOf<
      Option.Option<ReadonlyArray<Action>>
    >();
    expectTypeOf(resolveSetting(gitBinaryPath, layers).value).toEqualTypeOf<string | null>();
    expectTypeOf(
      resolveSetting(mcpServerEnabled.of("tools", "Tools"), layers).value,
    ).toEqualTypeOf<boolean>();
  });
});

describe("a value that has a problem", () => {
  it("[MA-1124] is left out, and the next source applies", () => {
    const { value, source, problems } = resolveSetting(
      submodules,
      withProject({ machine: { [submodules.key]: "none" }, project: { [submodules.key]: "some" } }),
    );

    assert.deepStrictEqual([value, source], ["none", "machine"]);
    assert.deepStrictEqual(problems, [
      {
        kind: "ValueNotValid",
        file: "project",
        key: "worktrees.submodules",
        message: '"some" is not valid. Expected "recursive", "top-level", "none". The value is ignored.',
      },
    ]);
  });

  it("[SET-05] is a chat setting in the Project file, or a machine fact in a file of a Project", () => {
    const machine = { [sendShortcut.key]: "mod+enter", [gitBinaryPath.key]: "/usr/bin/git" };
    const kindsIn = (file: "machine" | "project") =>
      settingsFileProblems(definitions, file, machine).map(({ kind }) => kind);

    assert.strictEqual(resolveSetting(sendShortcut, machineOnly(machine)).value, "mod+enter");
    assert.strictEqual(resolveSetting(gitBinaryPath, machineOnly(machine)).value, "/usr/bin/git");
    assert.deepStrictEqual(kindsIn("machine"), []);
    assert.deepStrictEqual(kindsIn("project"), ["ScopeNotPermitted", "ScopeNotPermitted"]);
  });

  it("is a full list when one item is not valid", () => {
    const { value, source, problems } = resolveSetting(
      projectActions,
      withProject({
        machine: { [projectActions.key]: [setup] },
        project: { [projectActions.key]: [check, { name: "Build" }] },
      }),
    );

    assert.deepStrictEqual([value, source], [[setup], "machine"]);
    assert.deepStrictEqual(
      problems.map(({ message }) => message),
      [
        '[{"name":"Check","command":"pnpm test"},{"name":"Build"}] is not valid. Expected a list of up to 50 actions. The value is ignored.',
      ],
    );
  });
});

describe("a value that the Project file offers", () => {
  it("[MA-1124] is offered, and is never the value of the setting", () => {
    const { value, source, offered } = resolveSetting(
      projectActions,
      withProject({
        machine: { [projectActions.key]: [check] },
        projectFile: { [projectActions.key]: [setup] },
      }),
    );

    assert.deepStrictEqual([value, source], [[check], "machine"]);
    assert.deepStrictEqual(offered, Option.some([setup]));
  });

  it("follows the schema of the offer, and not the schema of the setting", () => {
    const values = { [projectActions.key]: [setup, check, setup] };
    const { offered, problems } = resolveSetting(projectActions, withProject({ projectFile: values }));
    const ofFile = settingsFileProblems(definitions, "projectFile", values);

    assert.deepStrictEqual(offered, Option.none());
    assert.deepStrictEqual(
      problems.map(({ kind, file }) => [kind, file]),
      [["ValueNotValid", "projectFile"]],
    );
    assert.deepStrictEqual(ofFile, problems);
    assert.deepStrictEqual(settingsFileProblems(definitions, "project", values), []);
  });
});

describe("the problems of one file", () => {
  it("[PF-03, MA-1124] has one problem for each key, in the order of the keys, and none for $schema", () => {
    const problems = settingsFileProblems(definitions, "projectFile", {
      $schema: "https://example.invalid/settings.schema.json",
      [fontSize.key]: "large",
      "worktrees.submodule": "none",
      [submodules.key]: 3,
    });

    assert.deepStrictEqual(problems, [
      {
        kind: "ScopeNotPermitted",
        file: "projectFile",
        key: "appearance.fontSize",
        message: "This file cannot hold this setting. The key is ignored.",
      },
      {
        kind: "UnknownKey",
        file: "projectFile",
        key: "worktrees.submodule",
        message: "Cogwork has no setting with this key. The key is ignored.",
      },
      {
        kind: "ValueNotValid",
        file: "projectFile",
        key: "worktrees.submodules",
        message: '3 is not valid. Expected "recursive", "top-level", "none". The value is ignored.',
      },
    ]);
  });

  it("names a key of a thing that is not in the list as unknown", () => {
    const listed = mcpServerEnabled.of("tools", "Tools");
    const problems = settingsFileProblems(
      [listed],
      "machine",
      { [listed.key]: false, "mcpServer.removed.enabled": false },
      [mcpServerEnabled],
    );

    assert.deepStrictEqual(
      problems.map(({ kind, key }) => [kind, key]),
      [["UnknownKey", "mcpServer.removed.enabled"]],
    );
  });
});

describe("the text of the expected value", () => {
  const withControl = (control: SettingControl, expected?: string) =>
    defineSetting({
      key: "chat.example",
      schema: Schema.Unknown,
      default: null,
      scopes: ["SettingsProfile"],
      title: "Example",
      description: "An example.",
      control,
      expected,
    });
  const range = { kind: "number", unit: "days", minimum: 1, maximum: 90 } as const;

  it.each([
    { text: "true or false", definition: withControl({ kind: "switch" }) },
    { text: '"recursive", "top-level", "none"', definition: submodules },
    {
      text: "null or a number from 1 to 90",
      definition: withControl({ ...range, valueWhenTurnedOn: 30 }),
    },
    { text: "a number from 1 to 90", definition: withControl(range) },
    { text: "a text", definition: withControl({ kind: "text" }) },
    { text: "null or a path", definition: gitBinaryPath },
    { text: "a color", definition: withControl({ kind: "text" }, "a color") },
  ])("is: $text", ({ text, definition }) => {
    assert.strictEqual(expectedSettingValue(definition), text);
  });
});
