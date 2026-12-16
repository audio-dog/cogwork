import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { observeHistory } from "./trigger-to-run-harness";
import { HistorySchema } from "./trigger-to-run-history-schema";
import {
  type Contract,
  factsByStep,
  type History,
  ownerViolation,
  runViolation,
} from "./trigger-to-run-rules";

// `it.effect.prop` gives one Scope and one `TestClock` to all runs of a property, and each history
// needs its own engine and its own clock.
const traceOf = (history: History) =>
  observeHistory(history).pipe(Effect.scoped, Effect.provide(TestClock.layer()));

const options = { timeout: 120_000, arbitrary: { runs: 100, size: 14, seed: 1694 } };

const ownerHolds = (contract: Contract) => (history: History) =>
  Effect.map(traceOf(history), (trace) => {
    assert.isNull(ownerViolation(history, factsByStep(history), trace, contract));
  });

describe("Trigger to Run, generated histories", () => {
  it.effect.prop(
    "each pull request with a failed check has an owner and a reason, by the processed revision",
    [HistorySchema],
    ([history]) => ownerHolds("processed-revision")(history),
    options,
  );

  it.effect.prop(
    "a Run starts for one input one time",
    [HistorySchema],
    ([history]) =>
      Effect.map(traceOf(history), (trace) => {
        assert.isNull(runViolation(history, trace));
      }),
    options,
  );
});
