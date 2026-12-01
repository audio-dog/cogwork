import { keyOf, WorkflowCatalogKey } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { Coordination } from "./coordination";
import { DaemonEventBus, make as makeDaemonEventBus } from "./daemon-event-bus";
import { IssueTracker, makeEmpty as makeEmptyIssueTracker } from "./issue-tracker";
import { emptyRegistry } from "./projector";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { trackerTriggerFilters } from "./tracker-trigger-source";
import { make } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import {
  coordinationService,
  lineage,
  record,
  selectedEvent,
  subscription,
  workflowService,
  observationServicesLayer,
} from "./trigger-observation-fixtures";
import { makeMemoryTriggerObservationStore, TriggerObservationStore } from "./trigger-observation-store";
import { type TriggerEvent, type TriggerSource, TriggerSources } from "./trigger-source";
import { Workflows } from "./workflow";

const notBlocked = Schema.decodeSync(WorkflowCatalogKey)("github.issue-not-blocked");

const observeBlockedIssue = Effect.fn("TriggerObservationTest.observeBlockedIssue")(function* (
  failureReasons?: TriggerEvent["failureReasons"],
) {
  const store = yield* makeMemoryTriggerObservationStore;
  const blocked = {
    event: { ...selectedEvent, passes: [], failureReasons },
    subscription: { ...subscription, filters: [notBlocked] },
    lineage,
  } satisfies TriggerAdmission;
  yield* store.putAll([blocked]);
  const github = {
    id: "github",
    entries: [],
    filters: trackerTriggerFilters("github"),
    availability: () => Effect.succeed({ _tag: "Available" }),
    observe: () => Stream.empty,
  } satisfies TriggerSource;
  const observation = yield* make.pipe(
    Effect.provide(observationServicesLayer),
    Effect.provideService(Workflows, workflowService(yield* Ref.make(record(true)))),
    Effect.provideService(
      Coordination,
      coordinationService(
        Effect.succeed([]),
        yield* Ref.make(0),
        yield* Ref.make<string | null>(selectedEvent.revision),
      ),
    ),
    Effect.provideService(TriggerSources, [github]),
    Effect.provideService(TriggerObservationStore, store),
    Effect.provideService(DaemonEventBus, yield* makeDaemonEventBus),
    Effect.provideService(IssueTracker, yield* makeEmptyIssueTracker),
    Effect.provideService(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
  );
  const unblock = store.refreshPending([{ ...blocked, event: { ...blocked.event, passes: [notBlocked] } }]);
  return { observation, unblock };
});

describe("TriggerObservation queue", () => {
  it.effect("holds a filtered-out admission in Waiting with its failing filter until it passes again", () =>
    Effect.gen(function* () {
      const { observation, unblock } = yield* observeBlockedIssue();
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
