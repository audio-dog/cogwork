import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { observeHistory } from "./trigger-to-run-harness";
import { HistorySchema } from "./trigger-to-run-history-schema";
import { factsByStep, ownerViolation } from "./trigger-to-run-rules";

describe("Trigger to Run, generated histories, the rule of NW-03", () => {
  it.effect.prop(
    "each pull request with a failed check has an owner and a reason",
    [HistorySchema],
    ([history]) =>
      observeHistory(history).pipe(
        Effect.scoped,
        Effect.provide(TestClock.layer()),
        Effect.map((trace) => {
          assert.isNull(ownerViolation(history, factsByStep(history), trace, "owner-and-reason"));
        }),
      ),
    { timeout: 120_000, arbitrary: { runs: 100, size: 14, seed: 1694 } },
  );
});
