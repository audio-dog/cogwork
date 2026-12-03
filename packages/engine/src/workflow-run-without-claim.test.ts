import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { CoordinationError } from "./coordination";
import { RunLedger } from "./run-ledger";
import { TriggerObservation } from "./trigger-observation";
import { admission } from "./workflow-run-admissions-fixtures";
import { requirements, testProgram } from "./workflow-run-fixtures";

const done = { summary: "Done", stuck: false, answers: { done: "yes" }, inputs: { notification: "Done" } };
const unobservedRevision = new CoordinationError({
  reason: "refused",
  retryable: false,
  message: "source revision must be observed first",
});

describe("WorkflowRun without a Claim", () => {
  it.effect(
    "reports a refused Claim as waiting with its reason, then runs the item when the Claim is free",
    () =>
      Effect.gen(function* () {
        const claimRefused = yield* Ref.make(true);
        const rejection = yield* Ref.make<string | null>(null);
        const observation = yield* TriggerObservation;
        const ledger = yield* RunLedger;
        const { runner, coordination } = yield* testProgram([done], {
          coordination: (service) => ({
            ...service,
            claim: (ref, input) =>
              Effect.flatMap(Ref.get(claimRefused), (refused) =>
                refused ? Effect.fail(unobservedRevision) : service.claim(ref, input),
              ),
          }),
        }).pipe(
          Effect.provideService(TriggerObservation, {
            ...observation,
            recordRejection: (_admission, reason) => Ref.set(rejection, reason),
            clearRejection: () => Ref.set(rejection, null),
          }),
        );
        const attempt = Effect.fn("WorkflowRunTest.attemptWithoutClaim")(function* () {
          return {
            outcome: yield* runner.execute(admission),
            rejection: yield* Ref.get(rejection),
            runs: (yield* ledger.listRuns(10)).length,
            attempts: (yield* Ref.get(coordination.attempts)).length,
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
              rejection: "The last try failed: source revision must be observed first",
              runs: 0,
              attempts: 0,
            },
            claimed: { outcome: "completed", rejection: null, runs: 1, attempts: 1 },
          },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
