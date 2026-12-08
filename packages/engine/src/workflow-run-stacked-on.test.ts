import { BranchName, StackedOn, type WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import type { CoordinationService } from "./coordination";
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

const recordedOn = (stackedOn: StackedOn) => (service: CoordinationService) => ({
  ...service,
  read: (ref: WorkItemRef) => Effect.map(service.read(ref), (view) => ({ ...view, stackedOn })),
});

describe("WorkflowRun, stacked on a pull request", () => {
  it.effect.each([
    { case: "offered on the same pull request", offer: offeredOn(above), coordination: undefined },
    { case: "offered on a different pull request", offer: offeredOn(below), coordination: undefined },
    { case: "offered on no pull request", offer: admission, coordination: undefined },
    {
      case: "recorded on a different pull request",
      offer: offeredOn(below),
      coordination: recordedOn(below),
    },
  ])("claims an item with the stack of its live read when it was $case", ({ offer, coordination: wrap }) =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram([done], {
        recheck: liveReadOn(above),
        coordination: wrap,
      });

      assert.strictEqual(yield* runner.execute(offer), "completed");
      assert.deepStrictEqual(yield* Ref.get(coordination.claimedStacks), [above]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
