import { BranchName, StackedOn } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { StackSelection } from "./stack-selection";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { Recheck } from "./trigger-source";
import { admission } from "./workflow-run-admissions-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };
const below = StackedOn.make({ pullRequest: 21, headBranch: BranchName.make("6-work"), stack: 3 });
const above = StackedOn.make({ pullRequest: 22, headBranch: BranchName.make("7-work"), stack: 3 });
const offeredOn = ({ pullRequest, headBranch, stack }: StackedOn): TriggerAdmission => ({
  ...admission,
  event: {
    ...admission.event,
    stackSelection: StackSelection.cases.StackedOn.make({ pullRequest, headBranch, stack }),
  },
});
const liveReadOn = (stackedOn: StackedOn) => Recheck.Matches({ workContext: undefined, stackedOn });

describe("WorkflowRun, stacked on a pull request", () => {
  it.effect("records the pull request, head branch, and stack of a live read that stacks the item", () =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram([done], { recheck: liveReadOn(below) });

      assert.strictEqual(yield* runner.execute(offeredOn(below)), "completed");
      assert.deepStrictEqual(yield* Ref.get(coordination.claimedStacks), [below]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect.each([
    { offered: "a different pull request", offer: offeredOn(below) },
    { offered: "no pull request", offer: admission },
  ])(
    "returns an item without a Claim when its live read stacks it, and it was offered on $offered",
    ({ offer }) =>
      Effect.gen(function* () {
        const { runner, coordination } = yield* testProgram([done], { recheck: liveReadOn(above) });

        assert.strictEqual(yield* runner.execute(offer), "restacked");
        assert.strictEqual(yield* Ref.get(coordination.claims), 0);
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("claims a retry with a stackedOn record instead of sending it back", () =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram([done], {
        recheck: liveReadOn(above),
        coordination: (service) => ({
          ...service,
          read: (ref) => Effect.map(service.read(ref), (view) => ({ ...view, stackedOn: below })),
        }),
      });

      assert.strictEqual(yield* runner.execute(offeredOn(below)), "completed");
      assert.strictEqual(yield* Ref.get(coordination.claims), 1);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
