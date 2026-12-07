import { keyOf, ParkReason } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { Coordination } from "./coordination";
import { enableGithubCodingPipeline, githubResponse, testLayer } from "./daemon-composition-fixtures";
import { TriggerObservation } from "./trigger-observation";
import { TriggerObservationStore } from "./trigger-observation-store";

const labels = ["needs-triage"];

describe("daemon composition, Attention", () => {
  it.effect("lists a condition park while its label holds, and not after the label is removed", () =>
    Effect.gen(function* () {
      const { rpc } = yield* enableGithubCodingPipeline();
      const coordination = yield* Coordination;
      const [admission] = yield* (yield* TriggerObservation).eligible;
      if (admission === undefined) return assert.fail("expected the labelled issue to be admitted");
      const item = admission.event.key;
      yield* (yield* TriggerObservationStore).putAll([admission]);
      yield* coordination.park(item, ParkReason.cases.Stuck.make({ summary: "Needs a person" }), {
        workflow: admission.subscription.workflow,
        operation: admission.subscription.operation,
      });
      const listedAfterPoll = Effect.fn("DaemonCompositionTest.listedAfterPoll")(function* () {
        yield* TestClock.adjust("1 minute");
        return (yield* rpc.ListWorkflowAttention()).parks.map((park) => keyOf(park.item));
      });

      const whileLabelled = yield* listedAfterPoll();
      labels.splice(0);
      const afterLabelRemoved = yield* listedAfterPoll();
      labels.push("needs-triage");
      const afterLabelAppliedAgain = yield* listedAfterPoll();
      const gate = (yield* coordination.read(item)).park?.reason._tag;

      assert.deepStrictEqual(
        { whileLabelled, afterLabelRemoved, afterLabelAppliedAgain, gate },
        {
          whileLabelled: [keyOf(item)],
          afterLabelRemoved: [],
          afterLabelAppliedAgain: [keyOf(item)],
          gate: "Stuck",
        },
      );
    }).pipe(Effect.provide(testLayer({ github: githubResponse(labels, []) })), Effect.scoped),
  );
});
