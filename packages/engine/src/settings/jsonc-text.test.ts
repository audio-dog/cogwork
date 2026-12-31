import { assert, describe, it } from "@effect/vitest";
import * as Result from "effect/Result";

import {
  appendListItem,
  parseJsoncArray,
  parseJsoncObject,
  removeListItem,
  removeObjectKey,
  setObjectKey,
} from "./jsonc-text";

const lines = (...text: ReadonlyArray<string>) => text.join("\n");

const commented = lines(
  "// My settings",
  "{",
  "  // Send with the Enter key",
  '  "chat.sendShortcut": "enter", // not mod+enter',
  "  /* the theme */",
  '  "appearance.theme": "dark", // at night',
  "",
  "  // the retention",
  "",
  '  "runs.conversationRetentionDays": 30 // one month',
  "}",
  "",
);

describe("the set of a key", () => {
  it("[SET-14] changes only the value of a key that is there", () => {
    assert.strictEqual(
      setObjectKey(commented, "chat.sendShortcut", "mod+enter"),
      lines(
        "// My settings",
        "{",
        "  // Send with the Enter key",
        '  "chat.sendShortcut": "mod+enter", // not mod+enter',
        "  /* the theme */",
        '  "appearance.theme": "dark", // at night',
        "",
        "  // the retention",
        "",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
    );
  });

  it("[MA-1137] puts a new key below the comment at the end of the line of the last key", () => {
    const text = lines("{", '  "appearance.theme": "dark" // at night', "}", "");
    assert.strictEqual(
      setObjectKey(text, "chat.sendShortcut", "enter"),
      lines("{", '  "appearance.theme": "dark", // at night', '  "chat.sendShortcut": "enter"', "}", ""),
    );
  });

  it("[MA-1137] changes the last of two equal keys, which is the one that applies", () => {
    assert.strictEqual(
      setObjectKey(lines("{", '  "a": 1,', '  "a": 2', "}"), "a", 3),
      lines("{", '  "a": 1,', '  "a": 3', "}"),
    );
  });

  it.each([
    {
      name: "a comma after the last key stays as a style",
      text: lines("{", '  "a": 1, /* one */ // and more', "}"),
      after: lines("{", '  "a": 1, /* one */ // and more', '  "b": 2,', "}"),
    },
    {
      name: "the new line has the indent of the last key",
      text: lines("{", '  "a": 1,', '    "c": 3', "}"),
      after: lines("{", '  "a": 1,', '    "c": 3,', '    "b": 2', "}"),
    },
    {
      name: "a comment below the last key stays below the new key",
      text: lines("{", '  "a": 1', "  // the end", "}"),
      after: lines("{", '  "a": 1,', '  "b": 2', "  // the end", "}"),
    },
    {
      name: "an object on one line gets a line for the new key",
      text: '{ "a": 1 }',
      after: lines('{ "a": 1,', '  "b": 2', "}"),
    },
    { name: "an empty object", text: "{}\n", after: lines("{", '  "b": 2', "}", "") },
    { name: "an empty file", text: "", after: lines("{", '  "b": 2', "}", "") },
    {
      name: "a file with only a comment",
      text: "// mine",
      after: lines("// mine", "{", '  "b": 2', "}", ""),
    },
  ])("[MA-1137] puts a new key on a line of its own: $name", ({ text, after }) => {
    assert.strictEqual(setObjectKey(text, "b", 2), after);
  });

  it("keeps the comments of an object with no key, also after a reset of the new key", () => {
    const text = lines("{", "  // nothing yet", "}");
    const edited = setObjectKey(text, "a", 1);
    assert.strictEqual(edited, lines("{", "  // nothing yet", "", '  "a": 1', "}"));
    assert.strictEqual(removeObjectKey(edited, "a"), lines("{", "  // nothing yet", "", "}"));
  });

  it("[MA-1137] writes a new value with the tabs and the line ends of the file", () => {
    assert.strictEqual(
      setObjectKey('/**\r\n * mine\r\n */\r\n{\r\n\t"a": 1\r\n}\r\n', "list", [{ name: "Setup" }]),
      '/**\r\n * mine\r\n */\r\n{\r\n\t"a": 1,\r\n\t"list": [\r\n\t\t{\r\n\t\t\t"name": "Setup"\r\n\t\t}\r\n\t]\r\n}\r\n',
    );
  });
});

describe("the removal of a key", () => {
  it("[SET-14, MA-1137] removes the first key with its comments, and keeps the comment above the next key", () => {
    assert.strictEqual(
      removeObjectKey(commented, "chat.sendShortcut"),
      lines(
        "// My settings",
        "{",
        "  /* the theme */",
        '  "appearance.theme": "dark", // at night',
        "",
        "  // the retention",
        "",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
    );
  });

  it("[SET-14, MA-1137] removes a later key with its comments, and keeps the comment of the key before", () => {
    assert.strictEqual(
      removeObjectKey(commented, "appearance.theme"),
      lines(
        "// My settings",
        "{",
        "  // Send with the Enter key",
        '  "chat.sendShortcut": "enter", // not mod+enter',
        "",
        "  // the retention",
        "",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
    );
  });

  it("removes the last key and the comma before it, and keeps a comment above an empty line", () => {
    assert.strictEqual(
      removeObjectKey(commented, "runs.conversationRetentionDays"),
      lines(
        "// My settings",
        "{",
        "  // Send with the Enter key",
        '  "chat.sendShortcut": "enter", // not mod+enter',
        "  /* the theme */",
        '  "appearance.theme": "dark" // at night',
        "",
        "  // the retention",
        "",
        "}",
        "",
      ),
    );
  });

  it.each([
    {
      name: "each comment line directly above the key goes",
      text: lines(
        "{",
        "  // far",
        "",
        "  // near",
        "  /* and",
        "     nearer */",
        '  "a": 1,',
        '  "b": 2',
        "}",
      ),
      after: lines("{", "  // far", "", '  "b": 2', "}"),
    },
    {
      name: "the comment on the line of the brace stays",
      text: lines("{ // mine", '  "a": 1,', '  "b": 2', "}"),
      after: lines("{ // mine", '  "b": 2', "}"),
    },
    {
      name: "a comma after the last key stays as a style",
      text: lines("{", '  "b": 2, // two', '  "a": 1, // one', "}"),
      after: lines("{", '  "b": 2, // two', "}"),
    },
    {
      name: "a comma at the start of the next line goes",
      text: lines("{", '  "a": 1 // one', '  , "b": 2', "}"),
      after: lines("{", '  "b": 2', "}"),
    },
    {
      name: "each of two equal keys goes",
      text: lines("{", '  "a": 1,', '  "b": 2,', '  "a": 3', "}"),
      after: lines("{", '  "b": 2', "}"),
    },
    {
      name: "a key that the file repeats many times goes",
      text: `{ ${'"a": 1, '.repeat(20_000)}"b": 2 }`,
      after: '{ "b": 2 }',
    },
    { name: "the first key of one line", text: '{ "a": 1, "b": 2 }', after: '{ "b": 2 }' },
    { name: "the last key of one line", text: '{ "b": 2, "a": 1 }', after: '{ "b": 2 }' },
    { name: "a key in one line", text: '{ "b": 2, "a": 1, "c": 3 }', after: '{ "b": 2, "c": 3 }' },
    { name: "the one key of one line", text: '{ "a": 1, }', after: "{ }" },
    {
      name: "a comment before the next key of the same line stays",
      text: '{ "a": 1, /* two */ "b": 2 }',
      after: '{ /* two */ "b": 2 }',
    },
    {
      name: "a comment above a line with two keys stays",
      text: lines("{", "  // both", '  "a": 1, "b": 2', "}"),
      after: lines("{", "  // both", '  "b": 2', "}"),
    },
    {
      name: "a key that is not in the file changes nothing",
      text: '{ "b": { "a": 1 } } // b',
      after: '{ "b": { "a": 1 } } // b',
    },
  ])("removes only the text of the key: $name", ({ text, after }) => {
    assert.strictEqual(removeObjectKey(text, "a"), after);
  });
});

describe("the edits of a list", () => {
  const rules = lines(
    "[",
    "  // the palette",
    '  { "key": "mod+k", "command": "palette.open" }, // mine',
    "  // the sidebar",
    '  { "key": "mod+b", "command": "sidebar.toggle" } // also mine',
    "]",
    "",
  );

  it("adds an item below the comment of the last item", () => {
    assert.strictEqual(
      appendListItem(rules, { key: "mod+j" }),
      lines(
        "[",
        "  // the palette",
        '  { "key": "mod+k", "command": "palette.open" }, // mine',
        "  // the sidebar",
        '  { "key": "mod+b", "command": "sidebar.toggle" }, // also mine',
        "  {",
        '    "key": "mod+j"',
        "  }",
        "]",
        "",
      ),
    );
  });

  it("makes the list in an empty file, and below the comments of a file with no list", () => {
    assert.strictEqual(appendListItem("", "a"), lines("[", '  "a"', "]", ""));
    assert.strictEqual(appendListItem("// my keys\n", "a"), lines("// my keys", "[", '  "a"', "]", ""));
  });

  it("removes an item with the comments on it", () => {
    assert.strictEqual(
      removeListItem(rules, 0),
      lines(
        "[",
        "  // the sidebar",
        '  { "key": "mod+b", "command": "sidebar.toggle" } // also mine',
        "]",
        "",
      ),
    );
  });

  it("changes nothing for an index with no item", () => {
    assert.strictEqual(removeListItem(rules, 2), rules);
    assert.strictEqual(removeListItem(rules, -1), rules);
  });
});

describe("the parse", () => {
  it("gives the values and the line of each key, and of the last of two equal keys", () => {
    assert.deepStrictEqual(
      parseJsoncObject(lines("// mine", "{", '  "a": 1, /* one', "  */", '  "b": [true],', '  "a": 2,', "}")),
      Result.succeed({
        value: { a: 2, b: [true] },
        lines: new Map([
          ["a", 6],
          ["b", 5],
        ]),
      }),
    );
  });

  it("gives the items of a list and the line of each item", () => {
    assert.deepStrictEqual(
      parseJsoncArray(lines("[", "  1,", "  // two", "  2,", "]")),
      Result.succeed({ value: [1, 2], lines: [2, 4] }),
    );
  });

  it.each(["", "// only a comment\n"])("gives no key and no item for a file with no value: %j", (text) => {
    assert.deepStrictEqual(parseJsoncObject(text), Result.succeed({ value: {}, lines: new Map() }));
    assert.deepStrictEqual(parseJsoncArray(text), Result.succeed({ value: [], lines: [] }));
  });

  it("gives a key `__proto__` as a key of the object", () => {
    const parsed = Result.getOrThrow(parseJsoncObject('{ "__proto__": { "a": 1 } }'));
    assert.deepStrictEqual(Object.keys(parsed.value), ["__proto__"]);
    assert.isUndefined(parsed.value["a"]);
  });

  it.each([
    {
      text: lines("{", '  "a": 1', '  "b": 2,', '  "c" 3', "}"),
      fault: { message: "Comma expected", line: 3 },
    },
    { text: lines("{", '  "a": 1,', "  b: 2", "}"), fault: { message: "Invalid symbol", line: 3 } },
    { text: lines("{", '  "a": 1,', "  2", "}"), fault: { message: "Property name expected", line: 3 } },
    { text: lines("{", '  "a": 1'), fault: { message: "Close brace expected", line: 2 } },
    {
      text: `{ "a": ${"[".repeat(100_000)}`,
      fault: { message: "The file has too many levels", line: 1 },
    },
    { text: "\n[]", fault: { message: "The file must hold one object", line: 1 } },
  ])("[MA-1138] gives no value for a text with a fault: $fault.message", ({ text, fault }) => {
    assert.deepStrictEqual(parseJsoncObject(text), Result.fail(fault));
  });

  it("[MA-1138] gives no item for a list with a fault and for a root that is not a list", () => {
    assert.deepStrictEqual(
      parseJsoncArray(lines("[", "  1", "  2", "]")),
      Result.fail({ message: "Comma expected", line: 3 }),
    );
    assert.deepStrictEqual(
      parseJsoncArray("{}"),
      Result.fail({ message: "The file must hold one list", line: 1 }),
    );
  });
});
