import { assert, describe, it } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Ref from "effect/Ref";

import { CoordinationError } from "./coordination";
import { RunLedger } from "./run-ledger";
import { TriggerObservation, type TriggerObservationService } from "./triggers/trigger-observation";
import { admission } from "./workflow-run-admissions-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };
const unobservedRevision = new CoordinationError({
  reason: "refused",
  retryable: false,
  message: "source revision must be observed first",
});
const failuresWithoutClaim = Metric.counter("cogwork_workflow_run_failures_without_claim_total", {
  description: "Workflow Run jobs that failed while they held no Claim.",
});

class WaitingReason extends Context.Service<WaitingReason, Ref.Ref<string | null>>()(
  "@cogwork/engine/workflow-run-without-claim.test/WaitingReason",
) {
  static readonly layer = Layer.effect(WaitingReason, Ref.make<string | null>(null));
}

const waitingObservation = (reason: Ref.Ref<string | null>): TriggerObservationService => {
  const unavailable = TriggerObservation.defaultValue();
  return {
    ...unavailable,
    recordRejection: (_admission, recorded) => Ref.set(reason, recorded),
    clearRejection: () => Ref.set(reason, null),
  };
};

const observationLayer = Layer.effect(TriggerObservation, Effect.map(WaitingReason, waitingObservation));

const testLayer = observationLayer.pipe(
  Layer.provideMerge(WaitingReason.layer),
  Layer.provideMerge(requirements),
);

describe("WorkflowRun without a Claim", () => {
  it.effect(
    "reports a refused Claim as waiting with its reason, then runs the item when the Claim is free",
    () =>
      Effect.gen(function* () {
        const claimRefused = yield* Ref.make(true);
        const reason = yield* WaitingReason;
        const ledger = yield* RunLedger;
        const { runner, coordination } = yield* testProgram([done], {
          coordination: (service) => ({
            ...service,
            claim: (ref, input) =>
              Effect.flatMap(Ref.get(claimRefused), (refused) =>
                refused ? Effect.fail(unobservedRevision) : service.claim(ref, input),
              ),
          }),
        });
        const attempt = Effect.fn("WorkflowRunTest.attemptWithoutClaim")(function* () {
          return {
            outcome: yield* runner.execute(admission),
            reason: yield* Ref.get(reason),
            runs: (yield* ledger.listRuns(10)).length,
            attempts: (yield* Ref.get(coordination.attempts)).length,
            failuresWithoutClaim: (yield* Metric.value(failuresWithoutClaim)).count,
          };
        });

        const refused = yield* attempt();
        yield* Ref.set(claimRefused, false);
        const claimed = yield* attempt();

        assert.deepStrictEqual(
          { refused, claimed },
          {
            refused: {
              outcome: "waiting",
              reason: "The last try failed: source revision must be observed first",
              runs: 0,
              attempts: 0,
              failuresWithoutClaim: 1,
            },
            claimed: { outcome: "completed", reason: null, runs: 1, attempts: 1, failuresWithoutClaim: 1 },
          },
        );
      }).pipe(Effect.provide(testLayer), Effect.scoped),
  );
});
