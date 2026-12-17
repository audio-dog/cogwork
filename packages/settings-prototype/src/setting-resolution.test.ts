import { assert, describe, it } from "@effect/vitest";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import { expectTypeOf } from "vitest";

import { makeSettingRegistry, setting, settingFamily, settingTableFaults } from "./setting-definition";
import {
  chatSendShortcut,
  permissionsDefaultMode,
  projectActions,
  prototypeRegistry,
  repositoryIgnored,
  runsConversationRetentionDays,
  worktreeLayoutCreate,
  worktreeSubmodules,
  type ProjectAction,
} from "./setting-definitions";
import {
  commandTextHash,
  resolveSetting,
  settingsFileProblems,
  type SettingsLayers,
  type SettingValues,
} from "./setting-resolution";

const machineOnly = (machine: SettingValues): SettingsLayers => ({ machine, project: Option.none() });

const withProject = (files: {
  readonly machine?: SettingValues;
  readonly projectFile?: SettingValues;
  readonly project?: SettingValues;
  readonly turnedOn?: ReadonlyArray<{ readonly key: string; readonly sha256: string }>;
}): SettingsLayers => ({
  machine: files.machine ?? {},
  project: Option.some({
    projectFile: files.projectFile ?? {},
    project: files.project ?? {},
    turnedOn: files.turnedOn ?? [],
  }),
});

describe("the order of the sources", () => {
  it("gives the default when no file has the key", () => {
    assert.deepStrictEqual(resolveSetting(worktreeSubmodules, withProject({})), {
      value: "recursive",
      source: "default",
      offered: Option.none(),
      problems: [],
    });
  });

  it("gives the Project file priority over the machine, and the Project priority over the Project file", () => {
    const files = {
      machine: { "worktree.submodules": "recursive" },
      projectFile: { "worktree.submodules": "none" },
    };
    const fromFile = resolveSetting(worktreeSubmodules, withProject(files));
    assert.deepStrictEqual([fromFile.value, fromFile.source], ["none", "projectFile"]);

    const fromApp = resolveSetting(
      worktreeSubmodules,
      withProject({ ...files, project: { "worktree.submodules": "top-level" } }),
    );
    assert.deepStrictEqual([fromApp.value, fromApp.source], ["top-level", "project"]);
  });

  it("uses only the machine for a thread with no Project", () => {
    const resolved = resolveSetting(worktreeSubmodules, machineOnly({ "worktree.submodules": "none" }));
    assert.deepStrictEqual([resolved.value, resolved.source], ["none", "machine"]);
  });

  it("keeps a null that a person set, in place of the default", () => {
    const nullable = setting({
      key: "example.limit",
      schema: Schema.NullOr(Schema.Finite),
      default: 5,
      scopes: ["SettingsProfile"],
      title: "Limit",
      description: "A limit, or null for none.",
    });
    assert.strictEqual(resolveSetting(nullable, machineOnly({ "example.limit": null })).value, null);
  });
});

describe("a value that is not valid", () => {
  it("applies the next source and gives the problem as data", () => {
    const resolved = resolveSetting(
      worktreeSubmodules,
      withProject({ machine: { "worktree.submodules": "none" }, project: { "worktree.submodules": "some" } }),
    );
    assert.deepStrictEqual([resolved.value, resolved.source], ["none", "machine"]);
    assert.deepStrictEqual(
      resolved.problems.map((problem) => [problem._tag, problem.file, problem.key]),
      [["ValueNotValid", "project", "worktree.submodules"]],
    );
  });

  it('accepts a number of days or the word "never", and no other value', () => {
    const days = (value: unknown) =>
      resolveSetting(runsConversationRetentionDays, machineOnly({ "runs.conversationRetentionDays": value }));
    assert.strictEqual(days(7).value, 7);
    assert.strictEqual(days("never").value, "never");
    assert.deepStrictEqual([days(0).value, days(0).source, days(0).problems.length], [30, "default", 1]);
    assert.deepStrictEqual([days("7").value, days("7").problems.length], [30, 1]);
  });

  it("ignores a key that the Project file cannot hold, and names the key", () => {
    const resolved = resolveSetting(
      permissionsDefaultMode,
      withProject({ projectFile: { "permissions.defaultMode": "full-access" } }),
    );
    assert.deepStrictEqual([resolved.value, resolved.source], ["ask", "default"]);
    assert.deepStrictEqual(resolved.problems, [
      { _tag: "ScopeNotPermitted", file: "projectFile", key: "permissions.defaultMode" },
    ]);
  });

  it("lists each problem of one file, and permits a $schema key", () => {
    const problems = settingsFileProblems(prototypeRegistry, "projectFile", {
      $schema: "https://example.invalid/settings.schema.json",
      "worktree.submodules": "none",
      "worktree.submodule": "none",
      "chat.sendShortcut": "enter",
      "repository.vendor/big.ignored": "yes",
    });
    assert.deepStrictEqual(
      problems.map((problem) => [problem._tag, problem.key]),
      [
        ["UnknownKey", "worktree.submodule"],
        ["ScopeNotPermitted", "chat.sendShortcut"],
        ["ValueNotValid", "repository.vendor/big.ignored"],
      ],
    );
  });
});

describe("a value of the Project file that is an Offer", () => {
  const setup: ProjectAction = { name: "Setup", command: "pnpm install", runOnWorktreeCreate: true };
  const dev: ProjectAction = { name: "Dev", command: "pnpm dev" };

  it("gives the actions of the person, and the list of the file only as the offer", () => {
    const resolved = resolveSetting(
      projectActions,
      withProject({
        machine: { "project.actions": [dev] },
        projectFile: { "project.actions": [setup, dev] },
      }),
    );
    assert.deepStrictEqual([resolved.value, resolved.source], [[dev], "machine"]);
    assert.deepStrictEqual(resolved.offered, Option.some([setup, dev]));
  });

  it("keeps a custom worktree command off until a person turns on its exact text", () => {
    const command = "./scripts/new-worktree.sh";
    const projectFile = { "worktree.layout.create": command };
    const off = resolveSetting(worktreeLayoutCreate, withProject({ projectFile }));
    assert.deepStrictEqual([off.value, off.source, off.offered], [null, "default", Option.some(command)]);

    const turnedOn = [{ key: "worktree.layout.create", sha256: commandTextHash(command) }];
    const on = resolveSetting(worktreeLayoutCreate, withProject({ projectFile, turnedOn }));
    assert.deepStrictEqual([on.value, on.source, on.offered], [command, "projectFile", Option.some(command)]);

    const changed = resolveSetting(
      worktreeLayoutCreate,
      withProject({ projectFile: { "worktree.layout.create": `${command} --fast` }, turnedOn }),
    );
    assert.deepStrictEqual([changed.value, changed.source], [null, "default"]);
  });

  it("does not let the app or the machine hold a custom worktree command", () => {
    const resolved = resolveSetting(
      worktreeLayoutCreate,
      withProject({
        machine: { "worktree.layout.create": "rm -rf /" },
        project: { "worktree.layout.create": "x" },
      }),
    );
    assert.deepStrictEqual(
      [resolved.value, resolved.problems.map((problem) => problem._tag)],
      [null, ["ScopeNotPermitted", "ScopeNotPermitted"]],
    );
  });
});

describe("a key with an identity", () => {
  it("holds a path with dots and slashes, and the value of the app has priority", () => {
    const ignored = repositoryIgnored.of("vendor/big.v2");
    assert.strictEqual(ignored.key, "repository.vendor/big.v2.ignored");
    const fromFile = resolveSetting(ignored, withProject({ projectFile: { [ignored.key]: true } }));
    assert.deepStrictEqual([fromFile.value, fromFile.source], [true, "projectFile"]);
    const fromApp = resolveSetting(
      ignored,
      withProject({ projectFile: { [ignored.key]: true }, project: { [ignored.key]: false } }),
    );
    assert.deepStrictEqual([fromApp.value, fromApp.source], [false, "project"]);
  });

  it("finds the definition of a key of a file by its first and last part", () => {
    const found = prototypeRegistry.lookup("repository.packages/a.b/c.d.ignored");
    assert.deepStrictEqual(
      Option.map(found, (definition) => definition.title),
      Option.some("Ignore the Repository packages/a.b/c.d"),
    );
    assert.isTrue(Option.isNone(prototypeRegistry.lookup("repository..ignored")));
    assert.isTrue(Option.isNone(prototypeRegistry.lookup("repository.vendor.hidden")));
  });
});

describe("the type of a read", () => {
  it("is the type of the definition, with no cast", () => {
    const layers = machineOnly({});
    expectTypeOf(resolveSetting(chatSendShortcut, layers).value).toEqualTypeOf<"enter" | "mod+enter">();
    expectTypeOf(resolveSetting(runsConversationRetentionDays, layers).value).toEqualTypeOf<
      number | "never"
    >();
    expectTypeOf(resolveSetting(projectActions, layers).value).toEqualTypeOf<ReadonlyArray<ProjectAction>>();
    expectTypeOf(resolveSetting(worktreeLayoutCreate, layers).value).toEqualTypeOf<string | null>();
    expectTypeOf(resolveSetting(repositoryIgnored.of("vendor/big"), layers).value).toEqualTypeOf<boolean>();
    expectTypeOf(resolveSetting(projectActions, layers).offered).toEqualTypeOf<
      Option.Option<ReadonlyArray<ProjectAction>>
    >();
  });
});

describe("the table of Setting definitions", () => {
  it("has no fault", () => {
    assert.deepStrictEqual(settingTableFaults(prototypeRegistry), []);
  });

  it("reports a key that a family also has, and a family whose field has a dot", () => {
    const options = {
      schema: Schema.Boolean,
      default: false,
      scopes: ["SettingsProfile"],
      description: "An example.",
    } as const;
    const registry = makeSettingRegistry(
      [setting({ ...options, key: "mcp.all.enabled", title: "All" })],
      [
        settingFamily({
          ...options,
          family: "mcp",
          field: "enabled",
          identityTitle: "name",
          title: (name) => name,
        }),
        settingFamily({
          ...options,
          family: "harness",
          field: "model.default",
          identityTitle: "id",
          title: (id) => id,
        }),
      ],
    );
    assert.deepStrictEqual(settingTableFaults(registry), [
      'The key "mcp.all.enabled" is also a key of a family.',
      'The family "harness" or its field "model.default" has a dot.',
    ]);
  });
});
