import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import type { CallerFacts } from "./tool-definition";
import { openToolHost } from "./tool-host";
import { callerFactsLayer, changeFacts, heron, readTool } from "./tool-host-fixtures";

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
  { startedBy: "parent-agent", names: ["thread-read", "thread-start", "result"] },
];

describe("the Tool list of a thread", () => {
  it.effect.each(callers)(
    "[TO-A1, AM-08, SL-40] a thread that $startedBy started has the Tools $names",
    ({ startedBy, names }) =>
      Effect.gen(function* () {
        yield* changeFacts({ startedBy });

        assert.deepStrictEqual(yield* openToolNames(), names);
      }).pipe(Effect.provide(callerFactsLayer)),
  );
});
