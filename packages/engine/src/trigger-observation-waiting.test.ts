import { keyOf, WorkflowCatalogKey, WorkflowDocument } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { makeScriptedSource } from "./scripted-source";
import { trackerTriggerEntries, trackerTriggerFilters } from "./tracker-trigger-source";
import {
  issueHasLabelKey,
  makeWorkspaceObservation,
  selectedDocument,
  selectedEvent,
  subscription,
  triggerId,
} from "./trigger-observation-fixtures";
import type { TriggerEvent } from "./trigger-source";

const notBlocked = WorkflowCatalogKey.make("github.issue-not-blocked");
const labelParameters = [{ id: "label", value: "ready-for-agent" }];
const labelled = {
  ...selectedEvent,
  entry: issueHasLabelKey,
  revision: "label:ready-for-agent:1500",
  atMillis: 1_500,
  parameters: labelParameters,
} satisfies TriggerEvent;

const observeBlockedIssue = Effect.fn("TriggerObservationTest.observeBlockedIssue")(function* (
  failureReasons?: TriggerEvent["failureReasons"],
) {
  const document = yield* Schema.decodeEffect(WorkflowDocument)({
    ...selectedDocument,
    triggers: [
      {
        id: triggerId,
        entry: issueHasLabelKey,
        parameters: labelParameters,
        filters: [{ entry: notBlocked }],
        start: subscription.operation,
      },
    ],
  });
  const scripted = yield* makeScriptedSource("github", trackerTriggerEntries("github"));
  const { observation, store } = yield* makeWorkspaceObservation({
    document,
    sources: [{ ...scripted.source, filters: trackerTriggerFilters("github") }],
  });
  const read = (passes: ReadonlyArray<WorkflowCatalogKey>) =>
    scripted.emit({ ...labelled, passes, failureReasons }).pipe(Effect.andThen(TestClock.adjust("1 second")));
  yield* read([]);
  return { observation, store, unblock: read([notBlocked]) };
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
        { filter: notBlocked, reason: "blocked by #1050, #1051" },
      ]);

      const { waiting } = yield* observation.queue;

      assert.deepStrictEqual(
        waiting.map(({ reason }) => reason),
        ["blocked by #1050, #1051"],
      );
    }).pipe(Effect.scoped),
  );
});
