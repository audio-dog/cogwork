import { assert, describe, expectTypeOf, it } from "@effect/vitest";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import {
  defineSetting,
  defineSettingFamily,
  settingDefinitionOf,
  settingDefinitions,
  settingFamilies,
  settingTableFaults,
  type SettingsPageId,
} from "./definitions";
import { resolveSetting, settingsFileProblems } from "./resolve";

const switchFields = {
  schema: Schema.Boolean,
  default: true,
  scopes: ["SettingsProfile", "PrivateProjectOverlay"],
  description: "An example.",
  control: { kind: "switch" },
} as const;

const hostFamily = {
  ...switchFields,
  family: "sourceControl",
  field: "enabled",
  title: (host: string) => `Use ${host}`,
};

const anyHost = defineSettingFamily({ ...hostFamily, anyIdentity: true });
const listedHost = defineSettingFamily(hostFamily);

const mcpServerEnabled = defineSettingFamily({
  ...switchFields,
  family: "mcpServer",
  field: "enabled",
  title: (name) => `Use the MCP server ${name}`,
});

const githubKey = "sourceControl.hosts.github.com.enabled";

describe("a Setting definition", () => {
  it("[AS-3239] gives the two marks their defaults and leaves out each optional field that is not set", () => {
    assert.deepStrictEqual(
      defineSetting({
        key: "chat.example",
        schema: Schema.Boolean,
        default: false,
        scopes: ["SettingsProfile"],
        title: "Example",
        description: "An example.",
      }),
      {
        key: "chat.example",
        schema: Schema.Boolean,
        default: false,
        scopes: ["SettingsProfile"],
        title: "Example",
        description: "An example.",
        fileOnly: false,
        toolCanChange: true,
      },
    );
  });

  it("[AS-3239, SET-17] keeps each optional field, the mark for file only and the mark for the Tool", () => {
    const fields = {
      key: "worktrees.submodules",
      schema: Schema.Literals(["recursive", "none"]),
      default: "recursive",
      scopes: ["SettingsProfile", "ProjectInput", "PrivateProjectOverlay"],
      title: "Submodules",
      description: "The submodules of a new worktree.",
      descriptionByValue: { none: "No submodule." },
      statusByValue: { recursive: "Each submodule." },
      ariaLabel: "Submodules of a new worktree",
      page: "worktrees",
      section: "creation",
      searchTerms: "git nested",
      searchTargetId: "worktrees-submodules",
      control: {
        kind: "select",
        options: [
          { value: "recursive", label: "Recursive", description: "All levels.", icon: "layers" },
          { value: "none", label: "None" },
        ],
        triggerClassName: "w-40",
      },
      expected: "a mode",
      projectFileOffer: Schema.String,
      fileOnly: true,
      toolCanChange: false,
    } as const;

    assert.deepStrictEqual(defineSetting(fields), fields);
  });

  it("names the 16 pages of Settings", () => {
    expectTypeOf<SettingsPageId>().toEqualTypeOf<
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
      | "archive"
    >();
  });
});

describe("a family of keys with an identity", () => {
  it("[SET-06, SF-01] makes the definition of one thing, with its identity in the key and its name in the title", () => {
    const { key, title } = mcpServerEnabled.of("tools.example/v2", "Example tools");

    assert.deepStrictEqual(
      [key, title],
      ["mcpServer.tools.example/v2.enabled", "Use the MCP server Example tools"],
    );
  });

  it("[MA-1119, SF-01] divides a key at its first dot and its last dot", () => {
    const definition = Option.getOrThrow(settingDefinitionOf(githubKey, [], [anyHost]));

    assert.deepStrictEqual([definition.key, definition.title], [githubKey, "Use hosts.github.com"]);
    assert.deepStrictEqual(definition.scopes, ["SettingsProfile", "PrivateProjectOverlay"]);
    assert.strictEqual(resolveSetting(definition, { machine: {}, project: null }).value, true);
  });

  it.each([
    ["a family with a list of things", githubKey, listedHost],
    ["a different field", "sourceControl.hosts.github.com.hidden", anyHost],
    ["a different family", "sourceControls.hosts.github.com.enabled", anyHost],
    ["an empty identity", "sourceControl..enabled", anyHost],
    ["no identity", "sourceControl.enabled", anyHost],
  ])("gives no definition for %s", (_name, key, family) => {
    assert.isTrue(Option.isNone(settingDefinitionOf(key, [], [family])));
  });

  it("gives the definition of the list before the definition of a family", () => {
    const listed = listedHost.of("hosts.github.com", "GitHub");

    assert.strictEqual(Option.getOrThrow(settingDefinitionOf(githubKey, [listed], [anyHost])), listed);
  });

  it("checks the value of a key that only the family has", () => {
    const problemKinds = (value: Schema.Json) =>
      settingsFileProblems([], "machine", { [githubKey]: value }, [anyHost]).map(({ kind }) => kind);

    assert.deepStrictEqual(problemKinds(false), []);
    assert.deepStrictEqual(problemKinds("off"), ["ValueNotValid"]);
  });
});

describe("the check of the table", () => {
  it("[MA-1119] finds no fault in the table of the product", () => {
    assert.deepStrictEqual(settingTableFaults(settingDefinitions, settingFamilies), []);
  });

  it("permits two fields of one family, and a select whose options the schema accepts", () => {
    const hidden = defineSettingFamily({ ...hostFamily, field: "hidden" });
    const theme = defineSetting({
      ...switchFields,
      key: "appearance.theme",
      title: "Theme",
      schema: Schema.Literals(["light", "dark"]),
      default: "dark",
      control: {
        kind: "select",
        options: [
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ],
      },
    });

    assert.deepStrictEqual(settingTableFaults([theme], [listedHost, hidden]), []);
  });

  const example = defineSetting({ ...switchFields, key: "chat.example", title: "Example" });

  it.each([
    {
      name: "two definitions with one key",
      definitions: [example, example],
      families: [],
      faults: ['More than one definition has the key "chat.example".'],
    },
    {
      name: "two families with one form of a key",
      definitions: [],
      families: [listedHost, anyHost],
      faults: ['More than one family has the key form "sourceControl.<identity>.enabled".'],
    },
    {
      name: "a family with a dot",
      definitions: [],
      families: [defineSettingFamily({ ...hostFamily, family: "source.control" })],
      faults: ['The family "source.control" or its field "enabled" has a dot.'],
    },
    {
      name: "a field with a dot",
      definitions: [],
      families: [defineSettingFamily({ ...hostFamily, field: "models.hidden" })],
      faults: ['The family "sourceControl" or its field "models.hidden" has a dot.'],
    },
    {
      name: "a fixed key that is also a key of a family",
      definitions: [defineSetting({ ...switchFields, key: "mcpServer.all.enabled", title: "All" })],
      families: [mcpServerEnabled],
      faults: ['The key "mcpServer.all.enabled" is also a key of a family.'],
    },
    {
      name: "a default that the schema refuses",
      definitions: [
        defineSetting({
          key: "chat.limit",
          title: "Limit",
          description: "An example.",
          scopes: ["SettingsProfile"],
          schema: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 9 })),
          default: 10,
          control: { kind: "number", unit: "items", minimum: 1, maximum: 9 },
        }),
      ],
      families: [],
      faults: ['The schema of "chat.limit" refuses its default.'],
    },
    {
      name: "an option that the schema refuses",
      definitions: [
        defineSetting({
          ...switchFields,
          key: "appearance.theme",
          title: "Theme",
          schema: Schema.Literals(["light", "dark"]),
          default: "dark",
          control: { kind: "select", options: [{ value: "blue", label: "Blue" }] },
        }),
      ],
      families: [],
      faults: ['The schema of "appearance.theme" refuses its option "blue".'],
    },
    {
      name: "a definition with no control and no expected text",
      definitions: [
        defineSetting({
          key: "chat.actions",
          title: "Actions",
          description: "An example.",
          scopes: ["SettingsProfile"],
          schema: Schema.Array(Schema.String),
          default: [],
        }),
      ],
      families: [],
      faults: ['The definition "chat.actions" has no control and no expected text.'],
    },
    {
      name: "a family whose definitions have a fault",
      definitions: [],
      families: [defineSettingFamily({ ...hostFamily, control: undefined })],
      faults: ['The definition "sourceControl.<identity>.enabled" has no control and no expected text.'],
    },
  ])("[MA-1119] reports $name", ({ definitions, families, faults }) => {
    assert.deepStrictEqual(settingTableFaults(definitions, families), faults);
  });
});
