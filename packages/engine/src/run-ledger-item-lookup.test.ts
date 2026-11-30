import { WorkItemId, type WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { RunLedger, type RunLedgerService } from "./run-ledger";
import {
  type Equal,
  type Expect,
  layerMemory,
  otherWorkItem,
  record,
  workItem,
  workspace,
} from "./run-ledger-fixtures";

const bareWorkItem = Schema.decodeSync(WorkItemId)("7");

type _LatestRunForItemArgs = Expect<
  Equal<Parameters<RunLedgerService["latestRunForItem"]>, [WorkspaceId, WorkItemId]>
>;
type _ResolveWatchTargetArgs = Expect<
  Equal<Parameters<RunLedgerService["resolveWatchTarget"]>, [WorkItemId]>
>;

describe("RunLedger (memory)", () => {
  it.layer(layerMemory)((it) => {
    it.effect("resolves the latest run for an item by recency, whatever its status", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("running-older", 1000, { status: "running" }));
        yield* ledger.insertRun(record("failed-latest", 5000, { status: "failed", endedAtMillis: 5500 }));
        yield* ledger.insertRun(record("other-newest", 6000, { workItem: otherWorkItem, status: "running" }));

        const latest = yield* ledger.latestRunForItem(workspace, workItem);
        assert.strictEqual(latest?.id, "failed-latest");
      }),
    );
  });

  it.layer(layerMemory)((it) => {
    it.effect("returns null when the item has never run", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("other", 1000, { workItem: otherWorkItem }));
        assert.isNull(yield* ledger.latestRunForItem(workspace, workItem));
      }),
    );
  });
});

describe("RunLedger resolveWatchTarget (memory)", () => {
  const otherItem = Schema.decodeSync(WorkItemId)("#999");
  const targetId = (workItem: WorkItemId) =>
    Effect.flatMap(RunLedger, (ledger) => ledger.resolveWatchTarget(workItem)).pipe(
      Effect.map((run) => run?.id ?? null),
    );

  it.layer(layerMemory)((it) => {
    it.effect("prefers a running run over a more recent completed run", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("running", 1000, { status: "running" }));
        yield* ledger.insertRun(record("newer-done", 5000, { status: "succeeded", endedAtMillis: 5500 }));
        assert.strictEqual(yield* targetId(workItem), "running");
      }),
    );
  });

  it.layer(layerMemory)((it) => {
    it.effect("falls back to the most recent run when nothing is running", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("old-done", 1000, { status: "failed", endedAtMillis: 1500 }));
        yield* ledger.insertRun(record("new-done", 5000, { status: "succeeded", endedAtMillis: 5500 }));
        assert.strictEqual(yield* targetId(workItem), "new-done");
      }),
    );
  });

  it.layer(layerMemory)((it) => {
    it.effect("finds the item's run even when 50+ other items have started more recently", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("target", 1000, { status: "succeeded", endedAtMillis: 1500 }));
        yield* Effect.forEach(
          Array.from({ length: 60 }, (_, index) => index),
          (index) =>
            ledger.insertRun(
              record(`other-${index}`, 2000 + index, {
                workItem: otherItem,
                status: "succeeded",
                endedAtMillis: 2001 + index,
              }),
            ),
        );
        assert.strictEqual(yield* targetId(workItem), "target");
      }),
    );
  });

  it.layer(layerMemory)((it) => {
    it.effect("resolves the same run for the #-prefixed and bare forms", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("only", 1000, { status: "running" }));
        assert.strictEqual(yield* targetId(workItem), "only");
        assert.strictEqual(yield* targetId(bareWorkItem), "only");
      }),
    );
  });

  it.layer(layerMemory)((it) => {
    it.effect("returns null when the item has never run", () =>
      Effect.gen(function* () {
        const ledger = yield* RunLedger;
        yield* ledger.insertRun(record("other", 1000, { workItem: otherItem }));
        assert.isNull(yield* targetId(workItem));
      }),
    );
  });
});
