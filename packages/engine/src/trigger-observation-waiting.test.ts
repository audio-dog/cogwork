import { keyOf, type SchedulerQueue, type WorkflowCatalogKey } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { TestClock } from "effect/testing";

import { makeScriptedSource } from "./scripted-source";
import { trackerTriggerEntries, trackerTriggerFilters } from "./tracker-trigger-source";
import {
  issueHasLabelKey,
  labelledIssueEvent,
  makeWorkspaceObservation,
  notBlockedKey,
  notBlockedLabelDocument,
  selectedEvent,
  selectedIssueId,
} from "./trigger-observation-fixtures";
import type { TriggerEvent } from "./trigger-source";

const observeBlockedIssue = Effect.fn("TriggerObservationTest.observeBlockedIssue")(function* (
  failureReasons?: TriggerEvent["failureReasons"],
) {
  const scripted = yield* makeScriptedSource("github", trackerTriggerEntries("github"));
  const { observation, store } = yield* makeWorkspaceObservation({
    document: yield* notBlockedLabelDocument(issueHasLabelKey),
    sources: [{ ...scripted.source, filters: trackerTriggerFilters("github") }],
  });
  const read = (passes: ReadonlyArray<WorkflowCatalogKey>) =>
    scripted
      .emit({ ...labelledIssueEvent(selectedIssueId, 1_500), passes, failureReasons })
      .pipe(Effect.andThen(TestClock.adjust("1 second")));
  yield* read([]);
  return { observation, store, unblock: read([notBlockedKey]) };
});

describe("TriggerObservation queue", () => {
  it.effect(
    "holds a blocked item in Waiting and offers it on the first read that shows no open blockers",
    () =>
      Effect.gen(function* () {
        const { observation, store, unblock } = yield* observeBlockedIssue();
        const blockedQueue = yield* observation.queue;

        assert.deepStrictEqual(blockedQueue.queued, []);
        assert.deepStrictEqual(
          blockedQueue.waiting.map(({ workItem, reason }) => [workItem, reason]),
          [[keyOf(selectedEvent.key), "Issue is not blocked"]],
        );

        yield* unblock;
        const unblockedQueue = yield* observation.queue;

        assert.deepStrictEqual(
          unblockedQueue.queued.map(({ place, workItem }) => [place, String(workItem)]),
          [[1, keyOf(selectedEvent.key)]],
        );
        assert.deepStrictEqual(unblockedQueue.waiting, []);
        assert.deepStrictEqual(yield* store.admissions, []);
      }).pipe(Effect.scoped),
  );

  it.effect("gives the reason of a failing filter as the Waiting reason when the source knows it", () =>
    Effect.gen(function* () {
      const { observation } = yield* observeBlockedIssue([
        { filter: notBlockedKey, reason: "blocked by #1050, #1051" },
      ]);

      const { waiting } = yield* observation.queue;

      assert.deepStrictEqual(
        waiting.map(({ reason }) => reason),
        ["blocked by #1050, #1051"],
      );
    }).pipe(Effect.scoped),
  );

  it.effect(
    "shows a Run Plan rejection as the Waiting reason and keeps offering the item to the scheduler",
    () =>
      Effect.gen(function* () {
        const { observation, unblock } = yield* observeBlockedIssue();
        yield* unblock;
        const [admission] = yield* observation.eligible;
        if (admission === undefined) return assert.fail("the unblocked item is not eligible");
        const queueRow = ({ queued, waiting }: SchedulerQueue) => ({
          queued: queued.map(({ workItem }) => String(workItem)),
          waiting: waiting.map(({ workItem, reason }) => [String(workItem), reason]),
        });

        yield* observation.recordRejection(admission, "No MCP server that reads notion is ready");
        const rejected = {
          ...queueRow(yield* observation.queue),
          offered: (yield* observation.eligible).length,
        };
        yield* observation.clearRejection(admission);
        const cleared = queueRow(yield* observation.queue);

        assert.deepStrictEqual(
          { rejected, cleared },
          {
            rejected: {
              queued: [],
              waiting: [[keyOf(selectedEvent.key), "No MCP server that reads notion is ready"]],
              offered: 1,
            },
            cleared: { queued: [keyOf(selectedEvent.key)], waiting: [] },
          },
        );
      }).pipe(Effect.scoped),
  );
});
