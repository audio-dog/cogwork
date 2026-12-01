import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { RunSummary } from "./run";

const summary = {
  id: "run-1",
  workspace: "acme",
  workItem: "#623",
  operation: "implement",
  harness: "codex",
  branch: null,
  session: null,
  usage: null,
  status: "succeeded",
  startedAtMillis: 1,
  endedAtMillis: 2,
  eventCount: 0,
};

describe("RunSummary", () => {
  it.effect("defaults unpruned history and preserves a prune timestamp", () =>
    Effect.gen(function* () {
      const decode = Schema.decodeUnknownEffect(RunSummary);

      assert.isNull((yield* decode(summary)).eventsPrunedAtMillis);
      assert.strictEqual((yield* decode({ ...summary, eventsPrunedAtMillis: 3 })).eventsPrunedAtMillis, 3);
    }),
  );
});
