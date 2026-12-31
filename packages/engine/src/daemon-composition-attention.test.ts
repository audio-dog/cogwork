import { keyOf, ParkReason } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { Coordination } from "./coordination";
import { enableGithubCodingPipeline, githubResponse, testLayer } from "./daemon-composition-fixtures";
import { TriggerObservation } from "./triggers/trigger-observation";
import { TriggerObservationStore } from "./triggers/trigger-observation-store";

const issue = { open: true };
const openIssues = githubResponse(["needs-triage"], []);
const github: typeof globalThis.fetch = (input, init) => {
  const isIssueList = new URL(new Request(input, init).url).pathname.endsWith("/issues");
  return issue.open || !isIssueList ? openIssues(input, init) : Promise.resolve(Response.json([]));
};

describe("daemon composition, Attention", () => {
  it.effect(
    "lists a condition park while its issue is open, not once it closes, and again once it opens again",
    () =>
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

        const whileOpen = yield* listedAfterPoll();
        issue.open = false;
        const afterClose = yield* listedAfterPoll();
        issue.open = true;
        const afterReopen = yield* listedAfterPoll();
        const gate = (yield* coordination.read(item)).park?.reason._tag;

        assert.deepStrictEqual(
          { whileOpen, afterClose, afterReopen, gate },
          {
            whileOpen: [keyOf(item)],
            afterClose: [],
            afterReopen: [keyOf(item)],
            gate: "Stuck",
          },
        );
      }).pipe(Effect.provide(testLayer({ github })), Effect.scoped),
  );
});
