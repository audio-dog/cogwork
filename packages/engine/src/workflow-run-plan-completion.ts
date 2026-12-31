import type { WorkflowActionPlan } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import { actionPlanCompletion, RunCompletionRoute, stillOpenCompletion } from "./run-completion";
import { RunLedger } from "./run-ledger";
import { TriggerObservation } from "./triggers/trigger-observation";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import type { WorkflowActionPlanExecution } from "./workflow-action-plan";

export const make = Effect.gen(function* () {
  const ledger = yield* RunLedger;
  const triggerObservation = yield* TriggerObservation;

  return Effect.fn("WorkflowRun.planCompletion")(function* (
    plan: WorkflowActionPlan,
    admission: TriggerAdmission,
    execution: WorkflowActionPlanExecution,
  ) {
    const completion = actionPlanCompletion(execution);
    if (!RunCompletionRoute.$is("Complete")(completion.route)) return completion;
    const openReason = yield* triggerObservation.openReason(admission);
    if (Option.isNone(openReason)) return completion;
    const run = yield* ledger.getRun(plan.attempt);
    return stillOpenCompletion(openReason.value, plan.summary, run?.startedAtMillis);
  });
});
