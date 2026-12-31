import { BranchName, StackedOn, type WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import type { CoordinationService } from "./coordination";
import { StackSelection } from "./stack-selection";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { Recheck } from "./triggers/trigger-source";
import { admission } from "./workflow-run-admissions-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };
const below = StackedOn.make({ pullRequest: 21, headBranch: BranchName.make("6-work"), stack: 3 });
const above = StackedOn.make({ pullRequest: 22, headBranch: BranchName.make("7-work"), stack: 3 });
const offeredOn = (stackedOn: StackedOn): TriggerAdmission => ({
  ...admission,
  event: { ...admission.event, stackSelection: topOf(stackedOn) },
});
const topOf = ({ pullRequest, headBranch, stack }: StackedOn) =>
  StackSelection.cases.StackedOn.make({ pullRequest, headBranch, stack });
const liveReadOn = (stackSelection: StackSelection) =>
  Recheck.Matches({ workContext: undefined, stackSelection });
const baseBranch = StackSelection.cases.BaseBranch.make({ branch: "main" });

const recordedOn = (stackedOn: StackedOn) => (service: CoordinationService) => ({
  ...service,
  read: (ref: WorkItemRef) => Effect.map(service.read(ref), (view) => ({ ...view, stackedOn })),
});

describe("WorkflowRun, stacked on a pull request", () => {
  it.effect.each([
    {
      case: "a different top when it was offered on another pull request",
      live: topOf(above),
      coordination: undefined,
    },
    {
      case: "a different top when it was recorded on another pull request",
      live: topOf(above),
      coordination: recordedOn(below),
    },
    {
      case: "the base branch when it was recorded on a pull request",
      live: baseBranch,
      coordination: recordedOn(below),
    },
  ])("claims an item with the selection of its live read, $case", ({ live, coordination: wrap }) =>
    Effect.gen(function* () {
      const { runner, coordination } = yield* testProgram([done], {
        recheck: liveReadOn(live),
        coordination: wrap,
      });

      assert.strictEqual(yield* runner.execute(offeredOn(below)), "completed");
      assert.deepStrictEqual(yield* Ref.get(coordination.claimedStacks), [live]);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
