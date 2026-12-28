import {
  Cause,
  keyOf,
  ParkReason,
  RunId,
  WorkflowCatalogKey,
  WorkflowDocument,
  WorkflowNodeId,
  WorkItemId,
  WorkItemRef,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Latch from "effect/Latch";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import { bootControlStoreLayer } from "../control-store";
import { makeControlStoreCoordination } from "../coordination-control-store";
import { CoordinationWrites, layer as coordinationWritesLayer } from "../coordination-writes";
import { githubPullRequestEntries } from "../github/pull-request-trigger-source";
import { StackSelection } from "../stack-selection";
import { handOffAdmission } from "../workflow-run-admission";
import { trackerTriggerEntries } from "./tracker-trigger-source";
import { admittedLineage, type TriggerAdmission } from "./trigger-observation-admission";
import { make as makeConditionState } from "./trigger-observation-condition-state";
import {
  conditionStateOf,
  coordinationService,
  issueHasLabelKey,
  labelledIssueEvent,
  labelParameters,
  makeWorkspaceObservation,
  notBlockedKey,
  notBlockedLabelDocument,
  notBlockedVerdict,
  selectedDocument,
  selectedIssueId,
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
import { ConditionState, type TriggerEvent, type TriggerSubscription } from "./trigger-source";

const github = { id: "github", entries: trackerTriggerEntries("github") } as const;
const noConditionStateOf = ({ key, workspace }: TriggerEvent) =>
  ConditionState.make({ key, workspace, assignees: [], conditions: [], filters: [] });
const checksFailedKey = WorkflowCatalogKey.make("github.pull-request-checks-failed");
const checksFailedDocument = () =>
  Schema.decodeEffect(WorkflowDocument)({
    ...selectedDocument,
    triggers: [{ id: triggerId, entry: checksFailedKey, parameters: [], start: subscription.operation }],
  });
const githubWithPullRequests = {
  id: "github",
  entries: [...trackerTriggerEntries("github"), ...githubPullRequestEntries],
} as const;

const conditionSubscription: TriggerSubscription = {
  ...subscription,
  entry: issueHasLabelKey,
  parameters: labelParameters,
  filters: [notBlockedKey],
  workspaces: [selectedWorkspaceId],
  catchUp: null,
};

const passingIssue = (id: string) => {
  const event = labelledIssueEvent(WorkItemId.make(id), 1_500);
  return { ...event, passes: [notBlockedKey] };
};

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
    activate: (subscriptions, atMillis) => counted(store.activate(subscriptions, atMillis)),
  } satisfies TriggerObservationStoreService;
};

const itemsOf = (admissions: ReadonlyArray<TriggerAdmission>) =>
  admissions.map(({ event }) => keyOf(event.key)).toSorted();

const processed = matchOf(passingIssue("#1"));
const unclaimed = matchOf(passingIssue("#2"));
const handOff = handOffAdmission(
  matchOf(passingIssue("#3")),
  WorkflowNodeId.make("review"),
  RunId.make("run-1"),
);
const parked = matchOf(passingIssue("#4"));

const labelTrigger = (label: string) => ({
  id: `${triggerId}-${label}`,
  entry: issueHasLabelKey,
  parameters: [{ id: "label", value: label }],
  start: subscription.operation,
});
const twoLabelDocument = () =>
  Schema.decodeEffect(WorkflowDocument)({
    ...selectedDocument,
    triggers: [labelTrigger("first"), labelTrigger("second")],
  });
const labelled = (label: string, atMillis: number) => {
  const event = labelledIssueEvent(selectedIssueId, atMillis);
  return conditionStateOf({
    ...event,
    revision: `label:${label}:${atMillis}`,
    parameters: [{ id: "label", value: label }],
  });
};
const firstLabel = labelled("first", 1_500);
const secondLabel = labelled("second", 2_500);
const bothLabels = { ...firstLabel, conditions: [...firstLabel.conditions, ...secondLabel.conditions] };

const startAfterStoredDecisions = Effect.fn("ConditionStateTest.startAfterStoredDecisions")(function* () {
  const store = yield* makeControlStoreTriggerObservationStore;
  const coordination = yield* makeControlStoreCoordination;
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
    document: yield* notBlockedLabelDocument(issueHasLabelKey),
    source: github,
    store,
    coordination,
  });

  assert.deepStrictEqual(itemsOf(yield* store.admissions), itemsOf([handOff, parked]));

  yield* scripted.emit(conditionStateOf(processed.event, notBlockedVerdict(true)));
  yield* scripted.emit(conditionStateOf(unclaimed.event, notBlockedVerdict(true)));
  yield* TestClock.adjust("1 second");

  assert.deepStrictEqual(itemsOf(yield* observation.eligible), itemsOf([unclaimed, handOff]));
});

layer(NodeServices.layer)((it) => {
  it.effect("writes no admission and no source revision when a poll reads a held condition again", () =>
    Effect.gen(function* () {
      const store = yield* makeMemoryTriggerObservationStore;
      const writes = yield* Ref.make(0);
      const { scripted, observed } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
        store: countingWrites(store, writes),
      });
      const issue = passingIssue("#1");
      const read = (state: ConditionState) =>
        scripted.emit(state).pipe(Effect.andThen(TestClock.adjust("1 second")));
      yield* read(conditionStateOf(issue, notBlockedVerdict(true)));
      yield* Ref.set(writes, 0);

      yield* read(conditionStateOf(issue, notBlockedVerdict(true)));
      yield* read(conditionStateOf(issue, notBlockedVerdict(false)));

      assert.strictEqual(yield* Ref.get(observed), 1);
      assert.strictEqual(yield* Ref.get(writes), 0);
    }).pipe(Effect.scoped),
  );

  it.effect("decides an item from each Condition state its source reports", () =>
    Effect.gen(function* () {
      const { observation, scripted } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
      });
      const { key, workspace, assignees, entry, parameters, revision, cause, atMillis } = labelledIssueEvent(
        selectedIssueId,
        1_500,
      );
      const reported = (conditionHolds: boolean, reason: string | null) =>
        ConditionState.make({
          key,
          workspace,
          assignees,
          conditions: conditionHolds ? [{ entry, parameters, revision, cause, atMillis }] : [],
          filters: [{ filter: notBlockedKey, holds: reason === null, reason }],
        });
      const decided = (state: ConditionState) =>
        scripted.emit(state).pipe(
          Effect.andThen(TestClock.adjust("1 second")),
          Effect.andThen(observation.queue),
          Effect.map(({ queued, waiting }) => ({
            queued: queued.map(({ workItem }) => String(workItem)),
            waiting: waiting.map(({ reason }) => reason),
          })),
        );

      assert.deepStrictEqual(
        [
          yield* decided(reported(true, "blocked by #9")),
          yield* decided(reported(true, null)),
          yield* decided(reported(false, null)),
        ],
        [
          { queued: [], waiting: ["blocked by #9"] },
          { queued: [keyOf(key)], waiting: [] },
          { queued: [], waiting: [] },
        ],
      );
    }).pipe(Effect.scoped),
  );

  it.effect("offers an item's newer condition once its Workflow processed the older one", () =>
    Effect.gen(function* () {
      const { observation, scripted, store } = yield* makeWorkspaceObservation({
        document: yield* twoLabelDocument(),
        source: github,
      });
      yield* scripted.emit(bothLabels);
      yield* TestClock.adjust("1 second");
      const [older] = yield* observation.eligible;
      if (older === undefined) return assert.fail("expected the older condition to be offered");

      yield* store.complete(older, "acted");
      yield* (yield* CoordinationWrites).publish(older.event.key);
      yield* TestClock.adjust("1 second");

      assert.deepStrictEqual(
        (yield* observation.eligible).map(({ event }) => event.revision),
        ["label:second:2500"],
      );
    }).pipe(Effect.provide(coordinationWritesLayer), Effect.scoped),
  );

  it.effect("observes an item's Source revision again, and offers the item, after Start over", () =>
    Effect.gen(function* () {
      const { observation, scripted, observed, store, coordination } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
      });
      const issue = passingIssue("#1");
      const read = () =>
        scripted
          .emit(conditionStateOf(issue, notBlockedVerdict(true)))
          .pipe(Effect.andThen(TestClock.adjust("1 second")));
      yield* read();
      const [match] = yield* observation.eligible;
      if (match === undefined) return assert.fail("expected the item to be offered");
      yield* store.complete(match, "acted");
      yield* (yield* CoordinationWrites).publish(issue.key);
      yield* TestClock.adjust("1 second");
      assert.deepStrictEqual(yield* observation.eligible, []);

      yield* observation.startOver(
        issue.key,
        coordination.startOver(issue.key).pipe(Effect.andThen(store.removeItem(keyOf(issue.key)))),
      );
      yield* read();

      assert.strictEqual(yield* Ref.get(observed), 2);
      assert.deepStrictEqual(itemsOf(yield* observation.eligible), [keyOf(issue.key)]);
    }).pipe(Effect.provide(coordinationWritesLayer), Effect.scoped),
  );

  it.effect("starts an item over only after a report of the item that is in admission", () =>
    Effect.gen(function* () {
      const observeGate = yield* Latch.make(true);
      const observedRevisions = yield* Ref.make<ReadonlyArray<string>>([]);
      const records = coordinationService(
        Effect.succeed([]),
        yield* Ref.make(0),
        yield* Ref.make<string | null>(null),
      );
      const { observation, scripted } = yield* makeWorkspaceObservation({
        document: yield* twoLabelDocument(),
        source: github,
        coordination: {
          ...records,
          observe: (ref, revision, cause) =>
            observeGate.await.pipe(
              Effect.andThen(Ref.update(observedRevisions, (all) => [...all, revision])),
              Effect.andThen(records.observe(ref, revision, cause)),
            ),
        },
      });
      const read = (state: ConditionState) =>
        scripted.emit(state).pipe(Effect.andThen(TestClock.adjust("1 second")));
      yield* read(firstLabel);
      yield* observeGate.close;
      yield* read(bothLabels);

      const startingOver = yield* observation
        .startOver(firstLabel.key, records.startOver(firstLabel.key))
        .pipe(Effect.forkChild({ startImmediately: true }));
      yield* observeGate.open;
      yield* Fiber.join(startingOver);
      yield* read(bothLabels);

      assert.deepStrictEqual(yield* Ref.get(observedRevisions), [
        "label:first:1500",
        "label:second:2500",
        "label:first:1500",
        "label:second:2500",
      ]);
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
        yield* Effect.provide(
          startAfterStoredDecisions(),
          bootControlStoreLayer(path.join(directory, "control.db"), {
            backupDirectory: path.join(directory, "backups"),
          }),
        );
      }).pipe(Effect.scoped),
  );

  it.effect("holds the stack selection of the latest read of an item, and decides the item again", () =>
    Effect.gen(function* () {
      const decided = yield* Ref.make<ReadonlyArray<string>>([]);
      const held = yield* makeConditionState((item) => Ref.update(decided, (current) => [...current, item]));
      const event = passingIssue("#1");
      const observed = StackSelection.cases.StackedOn.make({ pullRequest: 10, headBranch: "1", stack: null });
      const live = StackSelection.cases.StackedOn.make({ pullRequest: 11, headBranch: "2", stack: 4 });
      yield* held.report(keyOf(event.key), [event], observed);
      yield* held.refreshRead(keyOf(event.key), { filters: [], stackSelection: live });

      assert.deepStrictEqual(
        { stack: yield* held.stackOf(keyOf(event.key)), decided: yield* Ref.get(decided) },
        { stack: live, decided: [keyOf(event.key), keyOf(event.key)] },
      );
    }),
  );

  it.effect("keeps the verdict of a filter that a read of one item did not decide", () =>
    Effect.gen(function* () {
      const stackKey = WorkflowCatalogKey.make("github.blockers-have-open-pull-requests");
      const held = yield* makeConditionState(() => Effect.void);
      const passing = passingIssue("#1");
      const event = { ...passing, passes: [notBlockedKey, stackKey] };
      yield* held.report(keyOf(event.key), [event]);
      yield* held.refreshRead(keyOf(event.key), {
        filters: [{ filter: notBlockedKey, holds: false, reason: "blocked by #5" }],
      });

      assert.deepStrictEqual(
        (yield* held.heldOf(keyOf(event.key))).map(({ passes, failureReasons }) => ({
          passes,
          failureReasons,
        })),
        [{ passes: [stackKey], failureReasons: [{ filter: notBlockedKey, reason: "blocked by #5" }] }],
      );
    }),
  );

  it.effect("reports a condition ended only once a read of its item no longer holds it", () =>
    Effect.gen(function* () {
      const { observation, scripted } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
      });
      const parkedAt = passingIssue("#1");
      const labelledAgain = labelledIssueEvent(WorkItemId.make("#1"), 2_500);
      const endedAfter = Effect.fn("ConditionStateTest.endedAfter")(function* (state: ConditionState) {
        yield* scripted.emit(state);
        yield* TestClock.adjust("1 second");
        return yield* observation.ended(parkedAt);
      });

      assert.deepStrictEqual(
        [
          yield* observation.ended(parkedAt),
          yield* endedAfter(conditionStateOf(labelledAgain, notBlockedVerdict(false, "blocked by #9"))),
          yield* endedAfter(noConditionStateOf(labelledAgain)),
        ],
        [false, false, true],
      );
    }).pipe(Effect.scoped),
  );

  it.effect(
    "reports a pull request condition ended once a read no longer holds it, and never an occurrence",
    () =>
      Effect.gen(function* () {
        const { observation, scripted } = yield* makeWorkspaceObservation({
          document: yield* checksFailedDocument(),
          source: githubWithPullRequests,
        });
        const checksFailed: TriggerEvent = {
          key: WorkItemRef.cases.PullRequest.make({ workspace: selectedWorkspaceId, number: 7 }),
          workspace: selectedWorkspaceId,
          entry: checksFailedKey,
          revision: "checks:sha-7",
          cause: Cause.cases.Unknown.make({}),
          atMillis: 1_500,
          assignees: ["owner"],
        };
        const comment = {
          ...checksFailed,
          entry: WorkflowCatalogKey.make("github.new-review-comment-from-person"),
        };
        const endedAfter = Effect.fn("ConditionStateTest.endedAfter")(function* (state: ConditionState) {
          yield* scripted.emit(state);
          yield* TestClock.adjust("1 second");
          return [yield* observation.ended(checksFailed), yield* observation.ended(comment)];
        });

        assert.deepStrictEqual(
          [
            yield* endedAfter(conditionStateOf(checksFailed)),
            yield* endedAfter(noConditionStateOf(checksFailed)),
          ],
          [
            [false, false],
            [true, false],
          ],
        );
      }).pipe(Effect.scoped),
  );

  it.effect("reports a condition ended only when the read that left it out looked for it", () =>
    Effect.gen(function* () {
      const held = yield* makeConditionState(() => Effect.void);
      const parkedAt = passingIssue("#1");
      const otherLabel = { ...conditionSubscription, parameters: [{ id: "label", value: "bug" }] };
      const endedAfterRead = Effect.fn("ConditionStateTest.endedAfterRead")(function* (
        subscriptions: ReadonlyArray<TriggerSubscription>,
      ) {
        yield* held.recordRead(keyOf(parkedAt.key), [], subscriptions);
        return yield* held.ended(parkedAt);
      });

      assert.deepStrictEqual(
        [yield* endedAfterRead([otherLabel]), yield* endedAfterRead([conditionSubscription])],
        [false, true],
      );
    }),
  );
});
