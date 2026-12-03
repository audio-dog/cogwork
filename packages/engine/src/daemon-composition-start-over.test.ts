import { keyOf, WorkItemId, WorkItemRef } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as TestClock from "effect/testing/TestClock";

import { enableGithubCodingPipeline, testLayer } from "./daemon-composition-fixtures";
import { RunLedger } from "./run-ledger";
import { Scheduler } from "./scheduler";

describe("daemon composition after Start over", () => {
  it.effect("deletes the Runs of the item, then starts a Run for it after the next poll", () =>
    Effect.gen(function* () {
      const { rpc, workspace } = yield* enableGithubCodingPipeline();
      const item = WorkItemRef.cases.Issue.make({ workspace, id: WorkItemId.make("#1") });
      const scheduler = yield* Scheduler;
      const ledger = yield* RunLedger;
      const runsOfItem = Effect.fn("DaemonCompositionTest.runsOfItem")(function* () {
        return (yield* ledger.runsForItem(workspace, WorkItemId.make(keyOf(item)))).length;
      });
      yield* rpc.SetScheduling({ desired: "running" });
      yield* scheduler.tick();
      yield* scheduler.awaitIdle;
      yield* TestClock.adjust("1 minute");
      const runsBeforeStartOver = yield* runsOfItem();

      yield* rpc.StartOver({ item });
      const runsAfterStartOver = yield* runsOfItem();
      yield* TestClock.adjust("1 minute");
      yield* scheduler.tick();
      yield* scheduler.awaitIdle;

      assert.deepStrictEqual(
        { runsBeforeStartOver, runsAfterStartOver, runsAfterNextPoll: yield* runsOfItem() },
        { runsBeforeStartOver: 1, runsAfterStartOver: 0, runsAfterNextPoll: 1 },
      );
    }).pipe(Effect.provide(testLayer()), Effect.scoped),
  );
});
