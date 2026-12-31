import { type WorkItemRef, WorkflowCatalogKey, WorkflowDocument } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";
import { TestClock } from "effect/testing";

import type { CoordinationService } from "./coordination";
import { CoordinationWrites, layer as coordinationWritesLayer } from "./coordination-writes";
import { trackerTriggerEntries } from "./triggers/tracker-trigger-source";
import {
  conditionStateOf,
  coordinationService,
  issueHasLabelKey,
  labelParameters,
  makeWorkspaceObservation,
  notBlockedKey,
  notBlockedLabelDocument,
  notBlockedVerdict,
  record,
  selectedDocument,
  selectedEvent,
  subscription,
  triggerId,
} from "./triggers/trigger-observation-fixtures";

const newCommentKey = WorkflowCatalogKey.make("github.new-comment-from-person");

const observeFilteredTrigger = Effect.fn("TriggerObservationTest.observeFilteredTrigger")(function* (
  entry: WorkflowCatalogKey,
  coordination?: CoordinationService,
) {
  yield* TestClock.setTime(1_000);
  const document = yield* notBlockedLabelDocument(entry);
  const { observation, scripted, current } = yield* makeWorkspaceObservation({
    document,
    source: { id: "github", entries: trackerTriggerEntries("github") },
    coordination,
  });
  const admitted = yield* observation.changes.pipe(
    Stream.take(1),
    Stream.runCollect,
    Effect.forkChild({ startImmediately: true }),
  );
  const first = {
    ...selectedEvent,
    entry,
    revision: `${entry}:1500`,
    atMillis: 1_500,
    parameters: labelParameters,
  };
  const isCondition = entry === issueHasLabelKey;
  const reportOf = (revision: string, passes: ReadonlyArray<WorkflowCatalogKey>) =>
    isCondition
      ? conditionStateOf({ ...first, revision }, notBlockedVerdict(passes.includes(notBlockedKey)))
      : { ...first, revision, passes };
  yield* scripted.emit(reportOf(first.revision, [notBlockedKey]));
  yield* Fiber.join(admitted);
  const redeliver = (revision: string, passes: ReadonlyArray<WorkflowCatalogKey>) =>
    scripted.emit(reportOf(revision, passes)).pipe(Effect.andThen(TestClock.adjust("1 second")));
  return { observation, first, redeliver, current, document };
});

describe("TriggerObservation filters", () => {
  it.effect("offers an admitted issue only while a redelivery still passes its Trigger's filters", () =>
    Effect.gen(function* () {
      const { observation, first, redeliver } = yield* observeFilteredTrigger(issueHasLabelKey);
      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [first.revision],
      );

      yield* redeliver(first.revision, []);
      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [],
      );

      yield* redeliver(first.revision, [notBlockedKey]);
      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [first.revision],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("offers a revision again after its Workflow is switched off and on only after a new read", () =>
    Effect.gen(function* () {
      const { observation, first, redeliver, current, document } =
        yield* observeFilteredTrigger(issueHasLabelKey);

      yield* Ref.set(current, record(false, document));
      assert.deepStrictEqual(yield* observation.eligible, []);
      yield* Ref.set(current, record(true, document));
      assert.deepStrictEqual(yield* observation.eligible, []);
      yield* redeliver(first.revision, [notBlockedKey]);

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [first.revision],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("offers a filtered-out admission again when it passes after a newer revision was observed", () =>
    Effect.gen(function* () {
      const latest = yield* Ref.make<string | null>(null);
      const seen = yield* Ref.make<ReadonlySet<string>>(new Set());
      const base = coordinationService(Effect.succeed([]), yield* Ref.make(0), latest);
      const coordination = {
        ...base,
        observe: (_ref: WorkItemRef, revision: string) =>
          Ref.modify(
            seen,
            (current) =>
              [current.has(revision) ? "redelivered" : "moved", new Set(current).add(revision)] as const,
          ).pipe(
            Effect.tap((outcome) =>
              Ref.update(latest, (previous) => (outcome === "moved" ? revision : previous)),
            ),
          ),
      } satisfies CoordinationService;
      const { observation, first, redeliver } = yield* observeFilteredTrigger(issueHasLabelKey, coordination);

      yield* redeliver(first.revision, []);
      yield* redeliver(`${issueHasLabelKey}:2500`, []);
      yield* redeliver(first.revision, [notBlockedKey]);

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [first.revision],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("offers nothing on a redelivery of a revision its Workflow processed", () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(1_000);
      const trigger = {
        id: triggerId,
        entry: issueHasLabelKey,
        parameters: labelParameters,
        start: subscription.operation,
      };
      const document = yield* Schema.decodeEffect(WorkflowDocument)({
        ...selectedDocument,
        triggers: [trigger, { ...trigger, id: "second-trigger" }],
      });
      const { observation, scripted, store } = yield* makeWorkspaceObservation({
        document,
        source: { id: "github", entries: trackerTriggerEntries("github") },
      });
      const admitted = yield* observation.changes.pipe(
        Stream.mapEffect(() => observation.eligible),
        Stream.filter((eligible) => eligible.length > 0),
        Stream.take(1),
        Stream.runCollect,
        Effect.forkChild({ startImmediately: true }),
      );
      const issue = {
        ...selectedEvent,
        entry: issueHasLabelKey,
        revision: `${issueHasLabelKey}:1500`,
        atMillis: 1_500,
        parameters: labelParameters,
      };
      yield* scripted.emit(conditionStateOf(issue));
      const [[processed] = []] = yield* Fiber.join(admitted);
      if (processed === undefined) return assert.fail("expected an admission");
      yield* store.complete(processed, "acted");
      yield* (yield* CoordinationWrites).publish(processed.event.key);

      yield* scripted.emit(conditionStateOf(issue)).pipe(Effect.andThen(TestClock.adjust("1 second")));

      assert.deepStrictEqual(yield* observation.eligible, []);
    }).pipe(Effect.provide(coordinationWritesLayer), Effect.scoped),
  );

  it.effect("keeps a catch-up Trigger's admission offered when a redelivery fails its filters", () =>
    Effect.gen(function* () {
      const { observation, first, redeliver } = yield* observeFilteredTrigger(newCommentKey);

      yield* redeliver(first.revision, []);

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event: candidate }) => candidate.revision),
        [first.revision],
      );
    }).pipe(Effect.scoped),
  );
});
