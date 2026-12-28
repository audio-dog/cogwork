import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { type CallerFacts, ThreadId } from "./tool-definition";
import { openToolHost } from "./tool-host";
import { callerFactsLayer, callOf, changeFacts, heron, readTool } from "./tool-host-fixtures";

const definitions = [
  readTool("thread-read"),
  readTool("thread-start"),
  readTool("result", ({ startedBy }) => startedBy === "trigger" || startedBy === "parent-agent"),
];

const openToolNames = Effect.fn("openToolNames")(function* () {
  const { tools } = yield* openToolHost(definitions, heron);
  return tools.map(({ name }) => name);
});

const callers: ReadonlyArray<{
  readonly startedBy: CallerFacts["startedBy"];
  readonly names: ReadonlyArray<string>;
}> = [
  { startedBy: "person", names: ["thread-read", "thread-start"] },
  { startedBy: null, names: ["thread-read", "thread-start"] },
  { startedBy: "trigger", names: ["thread-read", "thread-start", "result"] },
];

describe("the Tool list of a thread", () => {
  it.effect.each(callers)(
    "[TO-A1] a thread that $startedBy started has the Tools $names",
    ({ startedBy, names }) =>
      Effect.gen(function* () {
        yield* changeFacts({ startedBy });

        assert.deepStrictEqual(yield* openToolNames(), names);
      }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[TO-A1] a call of `result` in a thread that a person started does not run", () =>
    Effect.gen(function* () {
      const host = yield* openToolHost(definitions, heron);
      const { content, isError } = yield* host.call(callOf("result"));

      assert.isTrue(isError);
      assert.include(content[0].text, "tool-not-listed");
    }).pipe(Effect.provide(callerFactsLayer)),
  );

  it.effect("[AM-08, SL-40] a thread that an agent started has each Tool of its parent, and `result`", () =>
    Effect.gen(function* () {
      const ofParent = yield* openToolNames();
      yield* changeFacts({
        startedBy: "parent-agent",
        lineage: { parent: ThreadId.make("thread-egret"), relation: "subagent" },
      });

      assert.deepStrictEqual(yield* openToolNames(), [...ofParent, "result"]);
    }).pipe(Effect.provide(callerFactsLayer)),
  );
});
