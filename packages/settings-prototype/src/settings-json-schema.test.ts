import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { makeEditor, type EditorFile, type EditorLanguage } from "./editor-fixtures";
import { prototypeRegistry } from "./setting-definitions";
import { keybindingsJsonSchema, settingsJsonSchema } from "./settings-json-schema";

const ObjectSchemaShape = Schema.Struct({
  type: Schema.String,
  additionalProperties: Schema.Unknown,
  allowComments: Schema.Boolean,
  properties: Schema.Record(Schema.String, Schema.Unknown),
  patternProperties: Schema.Record(Schema.String, Schema.Unknown),
});
const shapeOf = Schema.decodeUnknownEffect(ObjectSchemaShape);

const machineSchema = settingsJsonSchema(prototypeRegistry, { file: "machine" });
const projectFileSchema = settingsJsonSchema(prototypeRegistry, {
  file: "projectFile",
  identities: { repository: ["vendor/big", "packages/api.v2"] },
});

const schemaUris = {
  machine: "file:///data/cache/schemas/settings.schema.json",
  projectFile: "https://cogwork.example/schemas/project-file.schema.json",
  keybindings: "file:///data/cache/schemas/keybindings.schema.json",
};
const loadable = {
  [schemaUris.machine]: machineSchema,
  [schemaUris.projectFile]: projectFileSchema,
  [schemaUris.keybindings]: keybindingsJsonSchema(),
};
const editor = makeEditor(loadable);

const lines = (...text: ReadonlyArray<string>) => text.join("\n");

const machineFile = (language: EditorLanguage, ...body: ReadonlyArray<string>): EditorFile => ({
  name: `data/settings.${language}`,
  language,
  text: lines("{", `  "$schema": "${schemaUris.machine}",`, ...body, "}"),
});

const projectFile = (...body: ReadonlyArray<string>): EditorFile => ({
  name: "project/.cogwork/settings.json",
  language: "json",
  text: lines("{", `  "$schema": "${schemaUris.projectFile}",`, ...body, "}"),
});

describe("the JSON Schema from the Setting definitions", () => {
  it.effect("is a flat object with the dotted keys, and a pattern for each key with an identity", () =>
    Effect.gen(function* () {
      const shape = yield* shapeOf(machineSchema);
      assert.deepStrictEqual(
        [shape.type, shape.additionalProperties, shape.allowComments],
        ["object", false, true],
      );
      assert.deepStrictEqual(Object.keys(shape.properties), [
        "$schema",
        "chat.sendShortcut",
        "appearance.theme",
        "notifications.turnSettled",
        "runs.conversationRetentionDays",
        "git.binaryPath",
        "permissions.defaultMode",
        "worktree.defaultMode",
        "worktree.submodules",
        "project.actions",
      ]);
      assert.deepStrictEqual(shape.properties["chat.sendShortcut"], {
        type: "string",
        enum: ["enter", "mod+enter"],
        title: "Send shortcut",
        description: "The key that sends a message.",
        default: "enter",
      });
      assert.deepStrictEqual(Object.keys(shape.patternProperties), ["^mcp\\.[\\s\\S]*?\\.enabled$"]);
    }),
  );

  it.effect("gives the Project file only the keys that name the Project input Scope", () =>
    Effect.gen(function* () {
      const shape = yield* shapeOf(projectFileSchema);
      assert.deepStrictEqual(Object.keys(shape.properties), [
        "$schema",
        "worktree.defaultMode",
        "worktree.submodules",
        "project.actions",
        "worktree.layout.create",
        "worktree.layout.remove",
        "repository.vendor/big.ignored",
        "repository.packages/api.v2.ignored",
      ]);
      assert.deepStrictEqual(Object.keys(shape.patternProperties), ["^repository\\.[\\s\\S]*?\\.ignored$"]);
    }),
  );

  it("loses the pattern when the identity part of the key has a check", () => {
    const withCheck = Schema.Record(
      Schema.TemplateLiteral(["mcp.", Schema.NonEmptyString, ".enabled"]),
      Schema.Boolean,
    );
    const document = Schema.toJsonSchemaDocument(withCheck, { onExcessProperty: "error" });
    assert.deepStrictEqual(Object.keys(document.schema), ["type", "propertyNames", "additionalProperties"]);
  });
});

describe("an editor with the JSON Schema", () => {
  it.effect("completes a key", () =>
    Effect.gen(function* () {
      const completions = yield* editor.completions(machineFile("json", '  "ch'), '  "ch');
      assert.includeMembers(completions, [
        "chat.sendShortcut",
        "runs.conversationRetentionDays",
        "project.actions",
      ]);
      assert.notInclude(completions, "worktree.layout.create");
    }),
  );

  it.effect("completes the fixed words of a value, and shows the description of the key", () =>
    Effect.gen(function* () {
      const incomplete = machineFile("json", '  "chat.sendShortcut": ');
      assert.deepStrictEqual(yield* editor.completions(incomplete, '"chat.sendShortcut": '), [
        '"enter"',
        '"mod+enter"',
      ]);
      const complete = machineFile("json", '  "chat.sendShortcut": "enter"');
      assert.include(
        yield* editor.hover(complete, '"chat.sendShortcut"'),
        "Send shortcut\\n\\nThe key that sends a message",
      );
    }),
  );

  it.effect(
    "shows an error for a bad value, for an unknown key, and for a bad value of a key with an identity",
    () =>
      Effect.gen(function* () {
        const file = machineFile(
          "json",
          '  "chat.sendShortcut": "space",',
          '  "runs.conversationRetentionDays": 0,',
          '  "runs.conversationRetentionDays2": "never",',
          '  "mcp.linear.enabled": "yes",',
          '  "mcp.github.enabled": false',
        );
        assert.deepStrictEqual(yield* editor.problems(file), [
          '3: Value is not accepted. Valid values: "enter", "mod+enter".',
          "4: Value is below the minimum of 1.",
          "5: Property runs.conversationRetentionDays2 is not allowed.",
          '6: Incorrect type. Expected "boolean".',
        ]);
      }),
  );

  it.effect("accepts a key that holds a path, and shows a key that the Project file cannot hold", () =>
    Effect.gen(function* () {
      const file = projectFile(
        '  "repository.vendor/big.ignored": true,',
        '  "repository.a.b/c.d.ignored": true,',
        '  "chat.sendShortcut": "enter"',
      );
      assert.deepStrictEqual(yield* editor.problems(file), ["5: Property chat.sendShortcut is not allowed."]);
    }),
  );

  it.effect("completes the key of a Repository that Cogwork knows, and no key from the pattern alone", () =>
    Effect.gen(function* () {
      const completions = yield* editor.completions(projectFile('  "repo'), '  "repo');
      assert.includeMembers(completions, [
        "repository.vendor/big.ignored",
        "repository.packages/api.v2.ignored",
      ]);
      const machineCompletions = yield* editor.completions(machineFile("json", '  "mcp'), '  "mcp');
      assert.isFalse(machineCompletions.some((label) => label.startsWith("mcp.")));
    }),
  );
});

describe("the keybindings file, which is a list and cannot hold a $schema key", () => {
  const file: EditorFile = {
    name: "data/keybindings.json",
    language: "json",
    text: lines(
      "[",
      "  // my palette key",
      '  { "key": "mod+k", "command": "palette.open" },',
      '  { "key": "mod+b", "command": "sidebar.open" }',
      "]",
    ),
  };

  it.effect("gets no check, and an error for the comment, in an editor that the person did not set up", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* editor.problems(file), ["2: Comments are not permitted in JSON."]);
    }),
  );

  it.effect("gets its check when the person gives the schema to the file name in the editor settings", () =>
    Effect.gen(function* () {
      const configured = makeEditor(loadable, [
        { uri: schemaUris.keybindings, fileMatch: ["**/keybindings.json"] },
      ]);
      assert.deepStrictEqual(yield* configured.problems(file), [
        '4: Value is not accepted. Valid values: "sidebar.toggle", "palette.open", "thread.new", "settings.open".',
      ]);
    }),
  );
});

describe("a comment in a Settings file", () => {
  const body = ["  // the Enter key sends", '  "chat.sendShortcut": "enter",'];
  const noSchemaKey = (language: EditorLanguage): EditorFile => ({
    name: `data/settings.${language}`,
    language,
    text: lines("{", ...body, "}"),
  });

  it.effect("is an error in a .json file that names no schema", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* editor.problems(noSchemaKey("json")), [
        "2: Comments are not permitted in JSON.",
        "3: Trailing comma",
      ]);
    }),
  );

  it.effect("is no error in a .json file whose $schema key loads the schema of Cogwork", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* editor.problems(machineFile("json", ...body)), []);
    }),
  );

  it.effect(
    "is no error when the $schema key has a path from the file, which is what the daemon writes",
    () =>
      Effect.gen(function* () {
        const projectSchema = "file:///data/cache/schemas/project-settings.schema.json";
        const withProjectSchema = makeEditor({
          [projectSchema]: settingsJsonSchema(prototypeRegistry, { file: "project" }),
        });
        const file: EditorFile = {
          name: "data/projects/0193e5a0/settings.json",
          language: "json",
          text: lines(
            "{",
            '  "$schema": "../../cache/schemas/project-settings.schema.json",',
            "  // no submodules here",
            '  "worktree.submodules": "all",',
            "}",
          ),
        };
        assert.deepStrictEqual(yield* withProjectSchema.problems(file), [
          '4: Value is not accepted. Valid values: "recursive", "top-level", "none".',
        ]);
      }),
  );

  it.effect("is an error again when the editor cannot load the schema", () =>
    Effect.gen(function* () {
      const file: EditorFile = {
        name: "project/.cogwork/settings.json",
        language: "json",
        text: lines("{", '  "$schema": "https://cogwork.example/not-published.json",', ...body, "}"),
      };
      assert.deepStrictEqual(yield* editor.problems(file), [
        "2: Unable to load schema from 'https://cogwork.example/not-published.json': The editor cannot load https://cogwork.example/not-published.json.",
        "3: Comments are not permitted in JSON.",
        "4: Trailing comma",
      ]);
    }),
  );

  it.effect("is no error in a .jsonc file, with a schema or with none", () =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* editor.problems(noSchemaKey("jsonc")), ["3: Trailing comma"]);
      assert.deepStrictEqual(yield* editor.problems(machineFile("jsonc", ...body)), []);
    }),
  );
});
