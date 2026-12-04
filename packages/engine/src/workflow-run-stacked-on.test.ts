import { BranchName, StackedOn } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { Recheck } from "./trigger-source";
import { admission } from "./workflow-run-admissions-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };
const below = StackedOn.make({ pullRequest: 21, headBranch: BranchName.make("6-work"), stack: 3 });

describe("WorkflowRun, stacked on a pull request", () => {
  it.effect("records the pull request, head branch, and stack of a live read that stacks the item", () =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram([done], {
        recheck: Recheck.Matches({ workContext: undefined, stackedOn: below }),
      });

      assert.strictEqual(yield* runner.execute(admission), "completed");
      assert.deepStrictEqual(yield* Ref.get(coordination.claimedStacks), [below]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
