import { assert, describe, it } from "@effect/vitest";
import * as Jsonc from "jsonc-parser";

import {
  appendListItem,
  parseJsoncArray,
  parseJsoncObject,
  removeObjectKey,
  setObjectKey,
} from "./jsonc-text";

const lines = (...text: ReadonlyArray<string>) => text.join("\n");

describe("a set keeps the text of the person", () => {
  it("changes one value and keeps each comment", () => {
    const text = lines(
      "// My settings",
      "{",
      "  // Send with the Enter key",
      '  "chat.sendShortcut": "enter", // not mod+enter',
      "  /* the theme */",
      '  "appearance.theme": "dark"',
      "}",
      "",
    );
    assert.strictEqual(
      setObjectKey(text, "chat.sendShortcut", "mod+enter"),
      text.replace('"enter",', '"mod+enter",'),
    );
  });

  it("puts a new key after the comment at the end of the line of the last key", () => {
    const text = lines("{", '  "appearance.theme": "dark" // at night', "}", "");
    assert.strictEqual(
      setObjectKey(text, "chat.sendShortcut", "enter"),
      lines("{", '  "appearance.theme": "dark", // at night', '  "chat.sendShortcut": "enter"', "}", ""),
    );
  });

  it("shows the defect of jsonc-parser that the test above corrects", () => {
    const text = lines("{", '  "appearance.theme": "dark" // at night', "}", "");
    const edits = Jsonc.modify(text, ["chat.sendShortcut"], "enter", {
      formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
    });
    assert.strictEqual(
      Jsonc.applyEdits(text, edits),
      lines("{", '  "appearance.theme": "dark",', '  "chat.sendShortcut": "enter" // at night', "}", ""),
    );
  });

  it("keeps a block comment and a comma that are after the last key", () => {
    const text = lines("{", '  "a": 1, /* one */ // and more', "}");
    assert.strictEqual(
      setObjectKey(text, "b", 2),
      lines("{", '  "a": 1, /* one */ // and more', '  "b": 2,', "}"),
    );
  });

  it("uses the tabs and the line ends of the file", () => {
    const text = '{\r\n\t"a": 1\r\n}\r\n';
    assert.strictEqual(
      setObjectKey(text, "list", [{ name: "Setup" }]),
      '{\r\n\t"a": 1,\r\n\t"list": [\r\n\t\t{\r\n\t\t\t"name": "Setup"\r\n\t\t}\r\n\t]\r\n}\r\n',
    );
  });

  it("makes the object when the file is empty or holds only a comment", () => {
    assert.strictEqual(setObjectKey("", "a", 1), lines("{", '  "a": 1', "}", ""));
    assert.strictEqual(setObjectKey("// mine\n", "a", 1), lines("// mine", "{", '  "a": 1', "}", ""));
    assert.strictEqual(setObjectKey("{}\n", "a", 1), lines("{", '  "a": 1', "}", ""));
    assert.strictEqual(
      setObjectKey(lines("{", "  // nothing yet", "}"), "a", 1),
      lines("{", "  // nothing yet", '  "a": 1', "}"),
    );
  });

  it("changes the last of two equal keys, which is the one that applies", () => {
    const text = lines("{", '  "a": 1,', '  "a": 2', "}");
    const edited = setObjectKey(text, "a", 3);
    assert.strictEqual(edited, lines("{", '  "a": 1,', '  "a": 3', "}"));
    assert.deepStrictEqual(parseJsoncObject(edited), { _tag: "Good", value: { a: 3 } });
  });

  it("keeps a key that holds a path", () => {
    const edited = setObjectKey("{}", "repository.vendor/big.v2.ignored", true);
    assert.deepStrictEqual(parseJsoncObject(edited), {
      _tag: "Good",
      value: { "repository.vendor/big.v2.ignored": true },
    });
  });
});

const removeWithJsoncParser = (text: string, key: string) =>
  Jsonc.applyEdits(
    text,
    Jsonc.modify(text, [key], undefined, {
      formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
    }),
  );

describe("a reset keeps the text of the person", () => {
  const commented = lines(
    "{",
    "  // Send with the Enter key",
    '  "chat.sendShortcut": "enter", // not mod+enter',
    "  // the theme",
    '  "appearance.theme": "dark", // at night',
    "  // the retention",
    '  "runs.conversationRetentionDays": 30 // one month',
    "}",
    "",
  );

  it("removes the first key with the comment at the end of its line, and keeps each other comment", () => {
    assert.strictEqual(
      removeObjectKey(commented, "chat.sendShortcut"),
      lines(
        "{",
        "  // Send with the Enter key",
        "  // the theme",
        '  "appearance.theme": "dark", // at night',
        "  // the retention",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
    );
  });

  it("removes a key in the middle and keeps the comment of the key before", () => {
    assert.strictEqual(
      removeObjectKey(commented, "appearance.theme"),
      lines(
        "{",
        "  // Send with the Enter key",
        '  "chat.sendShortcut": "enter", // not mod+enter',
        "  // the theme",
        "  // the retention",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
    );
  });

  it("removes the last key and the comma of the key before", () => {
    assert.strictEqual(
      removeObjectKey(commented, "runs.conversationRetentionDays"),
      lines(
        "{",
        "  // Send with the Enter key",
        '  "chat.sendShortcut": "enter", // not mod+enter',
        "  // the theme",
        '  "appearance.theme": "dark" // at night',
        "  // the retention",
        "}",
        "",
      ),
    );
  });

  it("shows the two defects of jsonc-parser that the tests above correct", () => {
    assert.strictEqual(
      removeWithJsoncParser(commented, "chat.sendShortcut"),
      lines(
        "{",
        '  "appearance.theme": "dark", // at night',
        "  // the retention",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
      "the removal of the first key removes the comment above the next key",
    );
    assert.strictEqual(
      removeWithJsoncParser(commented, "appearance.theme"),
      lines(
        "{",
        "  // Send with the Enter key",
        '  "chat.sendShortcut": "enter", // at night',
        "  // the retention",
        '  "runs.conversationRetentionDays": 30 // one month',
        "}",
        "",
      ),
      "the removal of a later key removes the comment at the end of the line of the key before",
    );
  });

  it("removes the one key of a file and keeps the comments", () => {
    assert.strictEqual(
      removeObjectKey(
        lines("// mine", "{", "  // the theme", '  "appearance.theme": "dark"', "}", ""),
        "appearance.theme",
      ),
      lines("// mine", "{", "  // the theme", "}", ""),
    );
  });

  it("removes a key from an object on one line", () => {
    assert.deepStrictEqual(parseJsoncObject(removeObjectKey('{ "a": 1, "b": 2, "c": 3 }', "b")), {
      _tag: "Good",
      value: { a: 1, c: 3 },
    });
    assert.deepStrictEqual(parseJsoncObject(removeObjectKey('{ "a": 1, "b": 2 }', "b")), {
      _tag: "Good",
      value: { a: 1 },
    });
  });

  it("removes the last key and leaves no comma that stops the parse", () => {
    const text = lines("{", '  "a": 1,', '  "b": 2', "}");
    const edited = removeObjectKey(text, "b");
    assert.deepStrictEqual(parseJsoncObject(edited), { _tag: "Good", value: { a: 1 } });
  });

  it("removes each of two equal keys", () => {
    const edited = removeObjectKey(lines("{", '  "a": 1,', '  "b": 0,', '  "a": 2', "}"), "a");
    assert.deepStrictEqual(parseJsoncObject(edited), { _tag: "Good", value: { b: 0 } });
  });

  it("changes nothing when the file does not have the key", () => {
    const text = lines("{", '  "a": 1 // one', "}");
    assert.strictEqual(removeObjectKey(text, "b"), text);
  });
});

describe("a list file", () => {
  it("puts a new item after the comment of the last item", () => {
    const text = lines("[", '  { "key": "mod+k", "command": "palette.open" } // mine', "]", "");
    assert.strictEqual(
      appendListItem(text, { key: "mod+b", command: "sidebar.toggle" }),
      lines(
        "[",
        '  { "key": "mod+k", "command": "palette.open" }, // mine',
        "  {",
        '    "key": "mod+b",',
        '    "command": "sidebar.toggle"',
        "  }",
        "]",
        "",
      ),
    );
  });

  it("makes the list when the file is empty", () => {
    assert.deepStrictEqual(parseJsoncArray(appendListItem("", { key: "a" })), {
      _tag: "Good",
      value: [{ key: "a" }],
    });
  });
});

describe("a parse", () => {
  it("accepts comments, a comma after the last key, and a file with no value", () => {
    assert.deepStrictEqual(parseJsoncObject('{ /* c */ "a": 1, // d\n}'), { _tag: "Good", value: { a: 1 } });
    assert.deepStrictEqual(parseJsoncObject(""), { _tag: "Good", value: {} });
    assert.deepStrictEqual(parseJsoncObject("// only a comment\n"), { _tag: "Good", value: {} });
  });

  it("gives the line of each fault and no part of the value", () => {
    const parsed = parseJsoncObject(lines("{", '  "a": 1,', '  "b" 2,', '  "c": 3', "}"));
    assert.deepStrictEqual(parsed, {
      _tag: "NotValid",
      faults: [{ message: "A colon must be here.", line: 3, column: 7 }],
    });
  });

  it("gives a fault when the file has no closing brace", () => {
    const parsed = parseJsoncObject(lines("{", '  "a": 1'));
    assert.deepStrictEqual(parsed, {
      _tag: "NotValid",
      faults: [{ message: "A closing brace must be here.", line: 2, column: 9 }],
    });
  });

  it("gives a fault when the file holds a value that is not an object", () => {
    assert.deepStrictEqual(parseJsoncObject("[]"), {
      _tag: "NotValid",
      faults: [{ message: "The file must hold one object.", line: 1, column: 1 }],
    });
    assert.strictEqual(parseJsoncArray("{}")._tag, "NotValid");
  });
});
