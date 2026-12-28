import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";

import { decodeWorkflowText } from "./document-decoder";
import { resultCheck } from "./result-check";

const textOf = (settings: ReadonlyArray<string>, body = "Do the work.") =>
  ["---", ...settings, "---", "", body, ""].join("\n");

const runText = (...settings: ReadonlyArray<string>) =>
  textOf(["name: Triage", "projects: each", "triggers:", "  - when: github.new-issue", ...settings]);

const triggerText = (...trigger: ReadonlyArray<string>) =>
  textOf(["name: Triage", "projects: each", "triggers:", ...trigger]);

const messageText = (...settings: ReadonlyArray<string>) =>
  textOf(["name: Summary", "triggers:", "  - when: schedule.every", "    interval: 1h", ...settings]);

const absent = "The document does not have this field";
const wrongDuration = "Use a number and m, h or d, for example 30m";
const wrongDate = "Use a date and a time, for example 2026-12-19T12:00";
const noTrigger = "A Workflow needs a Trigger";
const unsupported = (keyword: string) => `The check of a result does not support the keyword "${keyword}"`;

const refusals: ReadonlyArray<
  readonly [name: string, text: string, path: ReadonlyArray<string | number>, line: number, reason: string]
> = [
  ["no front matter", "Do the work.\n", [], 1, "The text has no front matter"],
  ["a front matter with no end", "---\nname: Triage\n", [], 1, "The text has no front matter"],
  [
    "YAML that does not parse",
    runText("model: a: b"),
    [],
    6,
    "Nested mappings are not allowed in compact mappings",
  ],
  ["an alias with no anchor", runText("model: *fast"), [], 6, 'The alias "*fast" has no anchor'],
  [
    "more aliases than the parser expands",
    runText("requires: &a [x]", `model-options: [${"*a, ".repeat(200)}]`),
    [],
    2,
    "Excessive alias count indicates a resource exhaustion attack",
  ],
  [
    "a front matter that is too long",
    runText(`model: ${"x".repeat(65_536)}`),
    [],
    2,
    "The front matter is longer than 65536 characters",
  ],
  ["a front matter that is a list", textOf(["- name"]), [], 2, "The front matter is not a list of fields"],
  ["an empty front matter", textOf([]), [], 2, "The front matter is not a list of fields"],
  [
    "`transitions`",
    runText("transitions:", "  - when: { role: done }"),
    ["transitions"],
    6,
    '"transitions" is not a field of a Workflow',
  ],
  [
    "`new-session` with no `sends-to`",
    runText("new-session: true"),
    ["new-session"],
    6,
    '"new-session" is not a field of a Workflow',
  ],
  [
    "a setting of a Run with `sends-to`",
    messageText("sends-to: thread-1", "account: claude"),
    ["account"],
    7,
    'A Workflow that sends a message has no setting of a Run: "account"',
  ],
  ["no `name`", textOf(["projects: each", "triggers: [{ when: github.new-issue }]"]), ["name"], 2, absent],
  ["no `interval`", triggerText("  - when: schedule.every"), ["triggers", 0, "interval"], 5, absent],
  ["no `at` of a time of day", triggerText("  - when: schedule.daily"), ["triggers", 0, "at"], 5, absent],
  ["a wrong `time-limit`", runText("time-limit: 2 hours"), ["time-limit"], 6, wrongDuration],
  [
    "a wrong `interval`",
    triggerText("  - when: schedule.every", "    interval: 90"),
    ["triggers", 0, "interval"],
    6,
    wrongDuration,
  ],
  ...["quiet-for", "at-most-every", "catch-up-at-most"].map(
    (key) =>
      [
        `a wrong \`${key}\``,
        triggerText("  - when: slack.message-in-channel", "    channel: C01", `    ${key}: soon`),
        ["triggers", 0, key],
        7,
        wrongDuration,
      ] as const,
  ),
  [
    "a wrong time of day",
    triggerText("  - when: schedule.daily", '    at: "9:00"'),
    ["triggers", 0, "at"],
    6,
    "Use a time of day, for example 09:00",
  ],
  ["One time with no `at`", triggerText("  - when: schedule.once"), ["triggers", 0, "at"], 5, wrongDate],
  [
    "One time with an empty `at`",
    triggerText("  - when: schedule.once", '    at: ""'),
    ["triggers", 0, "at"],
    6,
    wrongDate,
  ],
  [
    "One time with an `at` with no value",
    triggerText("  - when: schedule.once", "    at:"),
    ["triggers", 0, "at"],
    6,
    wrongDate,
  ],
  [
    "One time with a wrong `at`",
    triggerText("  - when: schedule.once", "    at: tomorrow"),
    ["triggers", 0, "at"],
    6,
    wrongDate,
  ],
  [
    "an empty `workflow` of a chain Trigger",
    triggerText("  - when: cogwork.run-ended", '    workflow: ""'),
    ["triggers", 0, "workflow"],
    6,
    "Expected a value with a length of at least 1",
  ],
  [
    "an empty list of `people`",
    triggerText("  - when: github.new-issue", "    started-by: { people: [] }"),
    ["triggers", 0, "started-by", "people"],
    6,
    "Use a list with at least one item",
  ],
  ["`sends-to` with no value", messageText("sends-to:"), ["sends-to"], 6, "Expected string"],
  [
    "an empty list of Triggers",
    textOf(["name: Triage", "projects: each", "triggers: []"]),
    ["triggers"],
    4,
    noTrigger,
  ],
  ["no key `triggers`", textOf(["name: Triage", "projects: each"]), ["triggers"], 2, noTrigger],
  [
    "`triggers` with no value",
    textOf(["name: Triage", "projects: each", "triggers:"]),
    ["triggers"],
    4,
    noTrigger,
  ],
  [
    "a Trigger with no `when`",
    triggerText("  - when: github.new-issue", "  - label: bug"),
    ["triggers", 1],
    6,
    "A Trigger needs `when`",
  ],
  [
    "a `when` that no entry has",
    triggerText("  - label: bug", "    when: github.new-star"),
    ["triggers", 0, "when"],
    6,
    'No Trigger has the key "github.new-star"',
  ],
  [
    "a Trigger that is not a schedule, with `sends-to`",
    textOf(["name: Tell me", "sends-to: thread-1", "triggers:", "  - when: github.new-issue"]),
    ["triggers", 0, "when"],
    5,
    "A Workflow that sends a message has only schedule Triggers",
  ],
  [
    "`started-by` on a Linear Trigger",
    triggerText("  - when: linear.new-issue", "    started-by: anyone"),
    ["triggers", 0, "started-by"],
    6,
    "Only a GitHub Trigger says who can start a Run",
  ],
  [
    "`filters` on an entry that has none",
    triggerText("  - when: github.new-commit", "    filters: [github.issue-not-blocked]"),
    ["triggers", 0, "filters"],
    6,
    "This Trigger has no filter",
  ],
  [
    "`where` on an entry that has no match",
    triggerText("  - when: github.new-commit", "    where: { verdict: approved }"),
    ["triggers", 0, "where"],
    6,
    'Only the Trigger "A Run of a Workflow ended" has a match',
  ],
  [
    "a parameter that the entry does not have",
    triggerText("  - when: github.new-commit", "    interval: 1h"),
    ["triggers", 0, "interval"],
    6,
    'The Trigger "github.new-commit" has no parameter "interval"',
  ],
  [
    "a `result` that is a list",
    runText("result: { type: array }"),
    ["result"],
    6,
    "The result schema is not an object",
  ],
  [
    "a body of spaces and new lines",
    textOf(["name: Triage", "projects: each", "triggers: [{ when: github.new-issue }]"], "  "),
    [],
    6,
    "A Workflow needs instructions",
  ],
  [
    "an empty body with `sends-to`",
    "---\nname: Tell me\nsends-to: thread-1\ntriggers: [{ when: schedule.every, interval: 1h }]\n---",
    [],
    6,
    "A Workflow that sends a message needs the text",
  ],
  [
    "two problems, with the later row of the table first in the text",
    triggerText("  - when: github.new-star", "time-limit: soon", "transitions: []"),
    ["transitions"],
    7,
    '"transitions" is not a field of a Workflow',
  ],
];

const unsupportedResults: ReadonlyArray<readonly [name: string, schema: string, reason: string]> = [
  ["`if`", "{ type: object, if: { required: [a] }, then: { required: [b] } }", unsupported("if")],
  [
    "a `pattern`",
    "{ type: object, properties: { a: { type: string, pattern: x } } }",
    unsupported("pattern"),
  ],
  [
    "a `pattern` of a field with the name `properties`",
    "{ type: object, properties: { properties: { type: string, pattern: x } } }",
    unsupported("pattern"),
  ],
  ["`patternProperties`", "{ type: object, patternProperties: { x: {} } }", unsupported("patternProperties")],
  ["an `enum` of lists", "{ type: object, properties: { a: { enum: [[1]] } } }", unsupported("enum")],
  [
    "a mix of schemas that no keyword names, at a field",
    "{ type: object, properties: { a: { type: object, properties: { b: {} }, additionalProperties: { type: string } } } }",
    "The check of a result does not support this schema",
  ],
  [
    "a mix of schemas that no keyword names",
    "{ type: object, properties: { a: {} }, additionalProperties: { type: string } }",
    "The check of a result does not support this schema",
  ],
];

const examples = {
  decoded: [
    "valid-correct-the-findings",
    "valid-follow-up-github",
    "valid-granola-to-issue-linear",
    "valid-implement-github",
    "valid-morning-summary",
    "valid-review",
    "valid-stacked-follow-up-github",
    "valid-stacked-implement-github",
    "valid-triage-github",
    "valid-verify-a-pull-request",
    "refused-a-chain-from-a-workflow-that-is-not-there",
    "refused-a-match-on-a-field-that-the-result-does-not-have",
    "refused-a-match-on-a-value-that-the-field-cannot-have",
  ],
  refused: [
    ["refused-a-transition", ["transitions"]],
    ["refused-message-with-a-harness", ["account"]],
    ["refused-message-with-an-issue-trigger", ["triggers", 0, "when"]],
    ["refused-no-instructions", []],
    ["refused-started-by-on-a-schedule", ["triggers", 0, "started-by"]],
  ],
} as const;

const readExample = Effect.fn("readExample")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  return yield* fs.readFileString(yield* path.fromFileUrl(new URL(`./example-${name}.md`, import.meta.url)));
});

layer(NodeServices.layer)("the example documents", (it) => {
  it.effect.each(examples.decoded)("[MA-511, MA-513] %s decodes", (name) =>
    Effect.gen(function* () {
      const text = yield* readExample(name);
      const document = yield* Effect.fromResult(decodeWorkflowText(text));

      assert.include(text, `name: ${document.settings.name}\n`);
      assert.isTrue(text.endsWith(`---\n${document.body}`));
    }),
  );

  it.effect.each(examples.refused)("[MA-511, MA-513] %s is a refusal", ([name, path]) =>
    Effect.gen(function* () {
      const decoded = decodeWorkflowText(yield* readExample(name));

      assert.deepStrictEqual<unknown>(
        Result.mapError(decoded, (refusal) => refusal.path),
        Result.fail(path),
      );
    }),
  );
});

describe("decodeWorkflowText", () => {
  it.each(refusals)("[MA-511, MA-513] refuses %s", (_name, text, path, line, reason) => {
    assert.deepStrictEqual<unknown>(decodeWorkflowText(text), Result.fail({ path, line, reason }));
  });

  it("accepts an empty list of Projects and the line ends of Windows", () => {
    const text = textOf(["name: Triage", "projects: []", "triggers: [{ when: github.new-issue }]"]);

    assert.deepStrictEqual<unknown>(
      decodeWorkflowText(text.replaceAll("\n", "\r\n")),
      Result.succeed({
        settings: { name: "Triage", projects: [], triggers: [{ when: "github.new-issue" }] },
        body: "\r\nDo the work.\r\n",
      }),
    );
  });

  it.each(unsupportedResults)("[MA-512, WM-34] refuses a `result` with %s", (_name, schema, reason) => {
    assert.deepStrictEqual<unknown>(
      decodeWorkflowText(runText(`result: ${schema}`)),
      Result.fail({ path: ["result"], line: 6, reason }),
    );
  });
});

describe("resultCheck", () => {
  const schema = {
    type: "object",
    required: ["verdict"],
    properties: {
      verdict: { enum: ["approved", "changes-requested"] },
      findings: { type: "array", items: { type: "string" } },
    },
  };

  it.effect.each([
    [{ findings: [] }, '["verdict"]'],
    [{ verdict: "rejected" }, '["verdict"]'],
    [{ verdict: "approved", findings: "none" }, '["findings"]'],
    [{ verdict: "approved", findings: [1] }, '["findings"][0]'],
    [["approved"], "Expected object"],
  ] as const)("[MA-512, WM-34] a result refuses the value %j", ([value, reason]) =>
    Effect.gen(function* () {
      const check = yield* Effect.fromResult(resultCheck(schema));
      const error = yield* Effect.flip(Schema.decodeUnknownEffect(check)(value));

      assert.include(error.message, reason);
    }),
  );

  it.effect("[MA-512, WM-34] a result accepts a value of its schema", () =>
    Effect.gen(function* () {
      const check = yield* Effect.fromResult(resultCheck(schema));
      const value = { verdict: "changes-requested", findings: ["No test"] };

      assert.deepStrictEqual<unknown>(yield* Schema.decodeEffect(check)(value), value);
    }),
  );
});
