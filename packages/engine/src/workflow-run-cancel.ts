import { ParkReason, type RunId } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { Coordination } from "./coordination";
import type { ManualCancellation } from "./run-control";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { TriggerObservationStore } from "./triggers/trigger-observation-store";
import { actedAdmission } from "./workflow-run-admission";
import * as RunAttempts from "./workflow-run-attempts";

export const make = Effect.fn("WorkflowRun.makeCancel")(function* (
  settleClaimed: RunAttempts.WorkflowRunAttempts["settleClaimed"],
) {
  const coordination = yield* Coordination;
  const observationStore = yield* TriggerObservationStore;

  const settleInterrupted = (claimed: Ref.Ref<RunAttempts.ClaimState>) =>
    Effect.flatMap(Ref.get(claimed), (state) =>
      settleClaimed(claimed, RunAttempts.ClaimState.$is("Attempted")(state) ? state.status : "interrupted"),
    );

  const parkRun = (
    admission: TriggerAdmission,
    reason: ParkReason,
    key: RunAttempts.ClaimedWork["key"],
    run: RunId,
  ) =>
    coordination
      .park(admission.event.key, reason, key)
      .pipe(Effect.andThen(observationStore.putAll([actedAdmission(admission, run)])));

  const parkCancelled =
    (admission: TriggerAdmission, claimed: Ref.Ref<RunAttempts.ClaimState>, run: RunId) =>
    ({ note }: ManualCancellation) =>
      Effect.flatMap(Ref.get(claimed), (state) =>
        RunAttempts.ClaimState.$is("Idle")(state)
          ? Effect.void
          : parkRun(admission, ParkReason.cases.Cancelled.make({ note }), state.key, run).pipe(
              Effect.andThen(settleInterrupted(claimed)),
            ),
      ).pipe(Effect.catchCause((cause) => Effect.logError("cancelled Run could not be parked", { cause })));

  return { settleInterrupted, parkCancelled };
});
