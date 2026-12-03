import { keyOf, type SchedulerQueue } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import { TestClock } from "effect/testing";

import { scriptedSource } from "./scripted-source";
import { trackerTriggerEntries, trackerTriggerFilters } from "./tracker-trigger-source";
import {
  conditionStateOf,
  issueHasLabelKey,
  labelledIssueEvent,
  makeWorkspaceObservation,
  notBlockedLabelDocument,
  notBlockedVerdict,
  selectedEvent,
  selectedIssueId,
} from "./trigger-observation-fixtures";
import type { ConditionState } from "./trigger-source";

const observeBlockedIssue = Effect.fn("TriggerObservationTest.observeBlockedIssue")(function* (
  reason: string | null = null,
) {
  const scripted = yield* scriptedSource("github", trackerTriggerEntries("github"));
  const { observation, store } = yield* makeWorkspaceObservation({
    document: yield* notBlockedLabelDocument(issueHasLabelKey),
    sources: [{ ...scripted.source, filters: trackerTriggerFilters("github") }],
  });
  const read = (filters: ConditionState["filters"]) =>
    scripted
      .emit(conditionStateOf(labelledIssueEvent(selectedIssueId, 1_500), filters))
      .pipe(Effect.andThen(TestClock.adjust("1 second")));
  const blockedBy = (blocker: string | null) => read(notBlockedVerdict(false, blocker));
  yield* blockedBy(reason);
  return { observation, store, unblock: read(notBlockedVerdict(true)), blockedBy };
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
      const { observation } = yield* observeBlockedIssue("blocked by #1050, #1051");

      const { waiting } = yield* observation.queue;

      assert.deepStrictEqual(
        waiting.map(({ reason }) => reason),
        ["blocked by #1050, #1051"],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("gives each Waiting item the time of the last read it was decided from", () =>
    Effect.gen(function* () {
      const { observation, blockedBy } = yield* observeBlockedIssue("blocked by #1050");
      const first = yield* observation.queue;
      yield* TestClock.adjust("1 minute");
      yield* blockedBy("blocked by #1051");
      const second = yield* observation.queue;

      const readMinutes = ({ waiting }: SchedulerQueue) =>
        waiting.map(({ reason, readAtMillis }) => [reason, Math.floor(readAtMillis / 60_000)]);

      assert.deepStrictEqual([first, second].map(readMinutes), [
        [["blocked by #1050", 0]],
        [["blocked by #1051", 1]],
      ]);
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
          waiting: waiting.map(({ workItem, reason, readAtMillis }) => [
            String(workItem),
            reason,
            readAtMillis,
          ]),
        });

        yield* observation.recordRejection(admission, "No MCP server that reads notion is ready");
        const rejectedQueue = queueRow(yield* observation.queue);
        const rejected = {
          ...rejectedQueue,
          offered: (yield* observation.eligible).length,
        };
        yield* observation.clearRejection(admission);
        const cleared = queueRow(yield* observation.queue);

        assert.deepStrictEqual(
          { rejected, cleared },
          {
            rejected: {
              queued: [],
              waiting: [[keyOf(selectedEvent.key), "No MCP server that reads notion is ready", 2_000]],
              offered: 1,
            },
            cleared: { queued: [keyOf(selectedEvent.key)], waiting: [] },
          },
        );
      }).pipe(Effect.scoped),
  );
});
