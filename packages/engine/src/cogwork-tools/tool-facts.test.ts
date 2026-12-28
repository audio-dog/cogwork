import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Equal from "effect/Equal";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { toolCatalog } from "./tool-catalog";
import { defineTool, type ListedTool, noInput } from "./tool-definition";
import { plainTool } from "./tool-host-fixtures";

type Facts = ListedTool["facts"];

const onlyReads: Facts = { onlyReads: true, canDestroy: false, reachesOutsideSystem: false };
const destroys: Facts = { onlyReads: false, canDestroy: true, reachesOutsideSystem: false };
const destroysOutside: Facts = { onlyReads: false, canDestroy: true, reachesOutsideSystem: true };
const changes: Facts = { onlyReads: false, canDestroy: false, reachesOutsideSystem: false };

const factsByName = new Map<string, Facts>([
  ["thread-list", onlyReads],
  ["thread-read", onlyReads],
  ["stack-state", { onlyReads: true, canDestroy: false, reachesOutsideSystem: true }],
  ["publish-pull-request", destroysOutside],
  ["restack-pull-request", destroysOutside],
  ["projects", destroysOutside],
  ["work-items", destroysOutside],
  ["settings", destroys],
  ["mcp-servers", destroys],
  ["workflows", destroys],
  ["runs", destroys],
  ["thread-queue", destroys],
  ["harness-accounts", destroys],
  ["thread-start", changes],
  ["thread-send", changes],
  ["thread-stop", changes],
  ["thread-update", changes],
  ["thread-answer", changes],
  ["thread-move", changes],
  ["thread-link", changes],
  ["thread-add-repository", changes],
  ["mark", changes],
  ["tell-person", changes],
  ["show-html", changes],
  ["ask-person", changes],
  ["request-secret", changes],
  ["result", changes],
]);

const toolsWithWrongFacts = (tools: ReadonlyArray<ListedTool>) =>
  tools.flatMap(({ name, facts }) => (Equal.equals(factsByName.get(name), facts) ? [] : [name]));

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

const toolsWithInput = (fault: string) => (tools: ReadonlyArray<ListedTool>) =>
  tools.flatMap(({ name, input }) =>
    Option.getOrThrow(encodeJson(Schema.toJsonSchemaDocument(input))).includes(fault) ? [name] : [],
  );

const toolsWithOpenNumbers = toolsWithInput('"Infinity"');
const toolsWithEmptyStruct = toolsWithInput('{"not":{"type":"null"}}');

const openNumber = Schema.DurationFromMillis;

const toolWith = <Input>(name: string, facts: Facts, input: Schema.Codec<Input, unknown>) =>
  defineTool({
    ...plainTool,
    name,
    input,
    facts,
    handler: () => Effect.succeed({ value: null }),
  });

describe("the facts of the Cogwork Tools", () => {
  it("[AS-6504, TO-23] each Tool of the catalog has the three facts of its row", () => {
    assert.deepStrictEqual(toolsWithWrongFacts(toolCatalog), []);
  });

  it("[AS-6504, TO-23] a wrong fact and a name with no row are faults", () => {
    const tools = [
      toolWith("projects", destroysOutside, noInput),
      toolWith("harness-accounts", destroys, noInput),
      toolWith("thread-list", changes, noInput),
      toolWith("thread-burn", destroys, noInput),
    ];

    assert.deepStrictEqual(toolsWithWrongFacts(tools), ["thread-list", "thread-burn"]);
  });

  it("[EN-03] each number of an input schema of the catalog is a finite number or an integer", () => {
    assert.deepStrictEqual(toolsWithOpenNumbers(toolCatalog), []);
  });

  it("[EN-03] a number that can be infinite is a fault, also inside a list", () => {
    const tools = [
      toolWith("runs", destroys, Schema.Struct({ seconds: Schema.Finite, count: Schema.Int })),
      toolWith("settings", destroys, Schema.Struct({ seconds: openNumber })),
      toolWith("mark", changes, Schema.Struct({ times: Schema.Array(openNumber) })),
    ];

    assert.deepStrictEqual(toolsWithOpenNumbers(tools), ["settings", "mark"]);
  });

  it("[TO-40] no input schema of the catalog has an empty struct, which accepts each field", () => {
    assert.deepStrictEqual(toolsWithEmptyStruct(toolCatalog), []);
  });

  it("[TO-40] an empty struct is a fault, also inside a field, and the schema for no input is not", () => {
    const tools = [
      toolWith("runs", destroys, noInput),
      toolWith("settings", destroys, Schema.Struct({})),
      toolWith("mark", changes, Schema.Struct({ options: Schema.Struct({}) })),
    ];

    assert.deepStrictEqual(toolsWithEmptyStruct(tools), ["settings", "mark"]);
  });
});
