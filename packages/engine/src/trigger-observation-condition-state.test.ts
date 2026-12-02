import {
  keyOf,
  ParkReason,
  RunId,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowNodeId,
  WorkItemId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { bootControlStoreLayer } from "./control-store";
import { makeControlStoreCoordination } from "./coordination-control-store";
import { trackerTriggerEntries } from "./tracker-trigger-source";
import { admittedLineage, type TriggerAdmission } from "./trigger-observation-admission";
import {
  issueHasLabelKey,
  makeWorkspaceObservation,
  selectedDocument,
  selectedEvent,
  selectedWorkspaceId,
  subscription,
  triggerId,
  workflowId,
} from "./trigger-observation-fixtures";
import {
  makeControlStoreTriggerObservationStore,
  makeMemoryTriggerObservationStore,
  type TriggerObservationStoreService,
} from "./trigger-observation-store";
import type { TriggerEvent, TriggerSubscription } from "./trigger-source";
import { handOffAdmission } from "./workflow-run-admission";

const notBlocked = WorkflowCatalogKey.make("github.issue-not-blocked");
const labelParameters = [{ id: "label", value: "ready-for-agent" }];
const github = { id: "github", entries: trackerTriggerEntries("github") } as const;

const conditionDocument = Schema.decodeEffect(WorkflowDocument)({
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

const conditionSubscription: TriggerSubscription = {
  ...subscription,
  entry: issueHasLabelKey,
  parameters: labelParameters,
  filters: [notBlocked],
  workspaces: [selectedWorkspaceId],
  catchUp: null,
};

const labelledIssue = (id: string, atMillis: number) =>
  ({
    ...selectedEvent,
    key: { _tag: "Issue", workspace: selectedWorkspaceId, id: WorkItemId.make(id) },
    entry: issueHasLabelKey,
    revision: `label:ready-for-agent:${atMillis}`,
    atMillis,
    parameters: labelParameters,
    passes: [notBlocked],
  }) satisfies TriggerEvent;

const matchOf = (event: TriggerEvent): TriggerAdmission => ({
  event,
  subscription: conditionSubscription,
  lineage: admittedLineage(event),
});

const countingWrites = (store: TriggerObservationStoreService, writes: Ref.Ref<number>) => {
  const counted = <A, E>(write: Effect.Effect<A, E>) =>
    Ref.update(writes, (count) => count + 1).pipe(Effect.andThen(write));
  return {
    ...store,
    putAll: (admissions) => counted(store.putAll(admissions)),
    complete: (admission, outcome) => counted(store.complete(admission, outcome)),
    fanOut: (admission, children) => counted(store.fanOut(admission, children)),
  } satisfies TriggerObservationStoreService;
};

const itemsOf = (admissions: ReadonlyArray<TriggerAdmission>) =>
  admissions.map(({ event }) => keyOf(event.key)).toSorted();

const startAfterStoredDecisions = Effect.fn("ConditionStateTest.startAfterStoredDecisions")(function* () {
  const store = yield* makeControlStoreTriggerObservationStore;
  const coordination = yield* makeControlStoreCoordination;
  const [processed, unclaimed, handedOff, parked] = ["#1", "#2", "#3", "#4"].map((id) =>
    matchOf(labelledIssue(id, 1_500)),
  );
  if (!processed || !unclaimed || !handedOff || !parked) return assert.fail("expected four matches");
  const handOff = handOffAdmission(handedOff, WorkflowNodeId.make("review"), RunId.make("run-1"));
  yield* Effect.forEach(
    [processed, unclaimed, handOff, parked],
    ({ event }) => coordination.observe(event.key, event.revision, event.cause),
    { concurrency: 1, discard: true },
  );
  yield* store.putAll([processed, unclaimed, handOff, parked]);
  yield* store.complete(processed, "acted");
  yield* coordination.park(parked.event.key, ParkReason.cases.Stuck.make({ summary: "needs a person" }), {
    workflow: workflowId,
    operation: subscription.operation,
  });

  const { observation, scripted } = yield* makeWorkspaceObservation({
    document: yield* conditionDocument,
    source: github,
    store,
    coordination,
  });

  assert.deepStrictEqual(itemsOf(yield* store.admissions), itemsOf([handOff, parked]));

  yield* scripted.emit(processed.event);
  yield* scripted.emit(unclaimed.event);
  yield* TestClock.adjust("1 second");

  assert.deepStrictEqual(itemsOf(yield* observation.eligible), itemsOf([unclaimed, handOff]));
});

layer(NodeServices.layer)((it) => {
  it.effect("makes no write when a poll reads a condition again, even when its filter verdict changes", () =>
    Effect.gen(function* () {
      const writes = yield* Ref.make(0);
      const store = countingWrites(yield* makeMemoryTriggerObservationStore, writes);
      const { observation, scripted, observed } = yield* makeWorkspaceObservation({
        document: yield* conditionDocument,
        source: github,
        store,
      });
      const issue = labelledIssue("#1", 1_500);
      const read = (event: TriggerEvent) =>
        scripted.emit(event).pipe(Effect.andThen(TestClock.adjust("1 second")));

      yield* read(issue);
      yield* read(issue);
      yield* read({ ...issue, passes: [] });

      assert.strictEqual(yield* Ref.get(observed), 1);
      assert.strictEqual(yield* Ref.get(writes), 0);
      assert.deepStrictEqual(yield* observation.eligible, []);
    }).pipe(Effect.scoped),
  );

  it.effect(
    "rebuilds unprocessed matches from the first read after a start, and withdraws their open rows",
    () =>
      Effect.gen(function* () {
        yield* TestClock.setTime(1_000);
        const fs = yield* FileSystem.FileSystem;
        const path = yield* Path.Path;
        const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cogwork-condition-state-" });
        yield* startAfterStoredDecisions().pipe(
          Effect.provide(bootControlStoreLayer(path.join(directory, "control.db"))),
        );
      }).pipe(Effect.scoped),
  );
});
