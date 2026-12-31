import { WorkflowAvailability, WorkflowCatalogKey } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";

import { make as makeDaemonEventBus } from "../daemon-event-bus";
import { makeEmpty as makeEmptyIssueTracker } from "../issue-tracker/issue-tracker";
import { emptyRegistry } from "../projector";
import { readOnlyRegistry } from "../registry-service";
import { trackerTriggerEntries } from "./tracker-trigger-source";
import {
  coordinationService,
  document,
  labelledIssueEvent,
  lineage,
  observationWith,
  record,
  selectedIssueId,
  subscription,
  workflowService,
} from "./trigger-observation-fixtures";
import { makeMemoryTriggerObservationStore } from "./trigger-observation-store";
import { SourceFailure, type TriggerSource } from "./trigger-source";

const condition = labelledIssueEvent(selectedIssueId, 1_000);
const unreadable = () =>
  Effect.fail(
    new SourceFailure({ source: "github", reason: "unavailable", retryAfterMillis: null, message: "down" }),
  );

const openReasonWith = Effect.fn("TriggerObservationTest.openReasonWith")(function* (
  stillHolds: NonNullable<TriggerSource["stillHolds"]>,
  event: typeof condition,
) {
  const observation = yield* observationWith({
    registry: readOnlyRegistry(emptyRegistry),
    workflows: workflowService(yield* Ref.make(record(true, document))),
    coordination: coordinationService(
      Effect.succeed([]),
      yield* Ref.make(0),
      yield* Ref.make<string | null>(null),
    ),
    sources: [
      {
        id: "github",
        entries: trackerTriggerEntries("github"),
        availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
        observe: () => Stream.empty,
        stillHolds,
      },
    ],
    store: yield* makeMemoryTriggerObservationStore,
    bus: yield* makeDaemonEventBus,
    tracker: yield* makeEmptyIssueTracker,
  });
  return yield* observation.openReason({ event, subscription, lineage });
});

describe("TriggerObservation open reason", () => {
  it.effect.each([
    {
      case: "still holds",
      read: () => Effect.succeed(true),
      reason: Option.some("the condition is still true"),
    },
    { case: "no longer holds", read: () => Effect.succeed(false), reason: Option.none() },
    {
      case: "cannot be read",
      read: unreadable,
      reason: Option.some("Cogwork could not read the item after the Run: down"),
    },
  ])("says why an item stays open when its condition $case", ({ read, reason }) =>
    Effect.gen(function* () {
      assert.deepStrictEqual(yield* openReasonWith(read, condition), reason);
    }).pipe(Effect.scoped),
  );

  it.effect("does not read an occurrence again, so a failed read cannot park it", () =>
    Effect.gen(function* () {
      const comment = { ...condition, entry: WorkflowCatalogKey.make("github.new-comment-from-person") };

      assert.deepStrictEqual(yield* openReasonWith(unreadable, comment), Option.none());
    }).pipe(Effect.scoped),
  );
});
