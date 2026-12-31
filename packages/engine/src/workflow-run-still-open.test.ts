import { keyOf, ParkReason } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import { RunLedger } from "./run-ledger";
import { WorkflowActionPlanStore } from "./workflow-action-plan-store";
import { admission } from "./workflow-run-admissions-fixtures";
import {
  decodeNode,
  documentWithTransition,
  waitForApprovalCatalogEntry,
  waitForApprovalEntry,
  workflow,
  workflowServiceFor,
} from "./workflow-run-documents-fixtures";
import { requirements, resultEvent, testProgram } from "./workflow-run-fixtures";

describe("WorkflowRun, item still open after its Run", () => {
  it.effect(
    "parks an item that is still open after its Run, and dates the attempt at the start of the Run",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(60_000);
        const { runner, coordination } = yield* testProgram([], {
          openReason: "the condition is still true",
          run: () =>
            Stream.fromEffect(
              TestClock.adjust("10 minutes").pipe(
                Effect.andThen(
                  resultEvent({
                    summary: "The failure is only in CI.",
                    stuck: false,
                    answers: { done: "yes" },
                    inputs: { notification: "No change" },
                  }),
                ),
              ),
            ),
        });

        assert.strictEqual(yield* runner.execute(admission), "completed");

        const runs = yield* (yield* RunLedger).listRuns(10);
        const attempts = yield* Ref.get(coordination.attempts);
        assert.deepStrictEqual(
          {
            statuses: runs.map(({ status }) => status),
            attempts: attempts.map(({ outcome, atMillis }) => [outcome, atMillis]),
            parks: (yield* Ref.get(coordination.parks)).map(({ reason }) => reason),
            processed: yield* coordination.processed,
          },
          {
            statuses: ["failed"],
            attempts: [["failed", 60_000]],
            parks: [
              ParkReason.cases.Stuck.make({
                summary:
                  "The agent reported done, and the condition is still true. The failure is only in CI.",
              }),
            ],
            processed: null,
          },
        );
      }).pipe(Effect.provide(requirements), Effect.scoped),
  );

  it.effect("parks an item that is still open after its approved plan runs", () =>
    Effect.gen(function* () {
      const waitingDocument = yield* documentWithTransition({
        when: [{ question: decodeNode("done"), choice: decodeNode("yes") }],
        actions: [{ entry: waitForApprovalEntry, parameters: [] }],
        handOff: null,
      });
      const { runner, coordination, observationStore } = yield* testProgram(
        [
          {
            summary: "Ready",
            stuck: false,
            answers: { done: "yes" },
            inputs: { approval_request: "Run this plan" },
          },
        ],
        { openReason: "the condition is still true" },
        workflowServiceFor(waitingDocument, [waitForApprovalCatalogEntry]),
      );
      yield* observationStore.putAll([admission]);
      yield* runner.execute(admission);
      const plan = yield* (yield* WorkflowActionPlanStore).pending(keyOf(admission.event.key), workflow);
      assert.isNotNull(plan);
      if (plan === null) return;

      yield* runner.approve({ item: admission.event.key, attempt: plan.attempt, digest: plan.digest });

      assert.strictEqual((yield* Ref.get(coordination.parks)).at(-1)?.reason._tag, "Stuck");
      assert.isNull(yield* coordination.processed);
    }).pipe(Effect.provide(requirements), Effect.scoped),
  );
});
