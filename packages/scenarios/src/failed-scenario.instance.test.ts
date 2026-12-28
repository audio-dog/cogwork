import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { runFailedScenario } from "./failed-scenario.mjs";

describe("a Scenario that fails", () => {
  it.live(
    "[FG-02] attaches the requests that the proxy refused and that the fake GitHub did not answer",
    () =>
      Effect.gen(function* () {
        const { exitCode, network } = yield* Effect.promise(runFailedScenario);
        assert.strictEqual(exitCode, 1);
        assert.include(network.refused, "CONNECT provider.invalid:443");
        assert.include(network.unanswered, "GET /not-there");
      }),
  );
});
