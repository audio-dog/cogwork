import { keyOf } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";

import { admission } from "./workflow-run-admissions-fixtures";
import { previousResultIssues, requirements, testProgram } from "./workflow-run-fixtures";

const mismatchedResult = { summary: "Done", stuck: false, answers: { done: "maybe" } };
const acceptedResult = {
  summary: "Done",
  stuck: false,
  answers: { done: "yes" },
  inputs: { notification: "Done" },
};

describe("WorkflowRun after Start over", () => {
  it.effect("gives the next Run of the item no issues from a result that it refused before", () =>
    Effect.gen(function* () {
      const { runner } = yield* testProgram([mismatchedResult, acceptedResult], {
        sessionKind: "opaque-handle",
      });
      assert.strictEqual(yield* runner.execute(admission), "retry");

      yield* runner.startOver(keyOf(admission.event.key));
      assert.strictEqual(yield* runner.execute(admission), "completed");

      assert.deepStrictEqual(yield* previousResultIssues(), []);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
