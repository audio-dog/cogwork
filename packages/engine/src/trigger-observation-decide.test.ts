import {
  BranchName,
  type HandbackRecord,
  ParkReason,
  ParkRecord,
  StackedOn,
  WorkflowCatalogKey,
  WorkItemId,
} from "@cogwork/contracts";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, layer } from "@effect/vitest";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Ref from "effect/Ref";
import { TestClock } from "effect/testing";
import * as Tracer from "effect/Tracer";

import { CoordinationGate, type CoordinationService, fold } from "./coordination";
import { layer as coordinationWritesLayer, withWriteSignals } from "./coordination-writes";
import { StackSelection } from "./stack-selection";
import { decideItem, type ItemFacts } from "./trigger-observation-eligibility";
import { Verdict } from "./trigger-observation-verdict";
import { trackerTriggerEntries } from "./triggers/tracker-trigger-source";
import { admittedLineage, type TriggerAdmission } from "./triggers/trigger-observation-admission";
import {
  conditionStateOf,
  coordinationService,
  event,
  issueHasLabelKey,
  labelledIssueEvent,
  lineage,
  makeWorkspaceObservation,
  notBlockedLabelDocument,
  notBlockedVerdict,
  subscription,
  workflowId,
} from "./triggers/trigger-observation-fixtures";
import { makeMemoryTriggerObservationStore } from "./triggers/trigger-observation-store";

class RecordedSpans extends Context.Service<RecordedSpans, Array<Tracer.NativeSpan>>()(
  "@cogwork/engine/trigger-observation-decide.test/RecordedSpans",
) {
  static readonly layer = Layer.sync(RecordedSpans, (): Array<Tracer.NativeSpan> => []);

  static readonly tracerLayer = Layer.effect(
    Tracer.Tracer,
    Effect.map(RecordedSpans, (spans) =>
      Tracer.make({
        span: (options) => {
          const span = new Tracer.NativeSpan(options);
          spans.push(span);
          return span;
        },
      }),
    ),
  ).pipe(Layer.provideMerge(RecordedSpans.layer));
}

const github = { id: "github", entries: trackerTriggerEntries("github") } as const;
const admission = { event, subscription, lineage };
const blocked = WorkflowCatalogKey.make("github.issue-not-blocked");

const recorded = StackedOn.make({ pullRequest: 11, headBranch: BranchName.make("2"), stack: 4 });

const viewOf = (processed: Record<string, string>, stackedOn: StackedOn | null = null) =>
  fold(
    {
      claim: null,
      attempts: [],
      handbacks: [],
      parks: [],
      revision: { observed: event.revision, processed },
      stackedOn,
    },
    "cogwork",
    0,
  );

const facts: ItemFacts = {
  stored: [admission],
  conditions: [],
  subscriptions: [subscription],
  enabled: new Set([workflowId]),
  view: viewOf({}),
  readAtMillis: 5_000,
};

const waitingAdmission = {
  event: { ...event, failureReasons: [{ filter: blocked, reason: "Blocked by #7" }] },
  subscription: { ...subscription, filters: [blocked] },
  lineage,
};

const stackedOnAdmission = (pullRequest: number, headBranch: string) => ({
  ...admission,
  event: {
    ...event,
    stackSelection: StackSelection.cases.StackedOn.make({ pullRequest, headBranch, stack: 4 }),
  },
});

const decisionCases: ReadonlyArray<{
  readonly name: string;
  readonly facts: ItemFacts;
  readonly conditionEntries: ReadonlyArray<WorkflowCatalogKey>;
  readonly verdicts: ReadonlyArray<Verdict>;
}> = [
  {
    name: "ready when its revision is open, unprocessed, and passes every filter",
    facts,
    conditionEntries: [],
    verdicts: [Verdict.Ready({ admission, actedOn: false })],
  },
  {
    name: "waiting with the failing filter's reason and when the item was read",
    facts: { ...facts, stored: [waitingAdmission], subscriptions: [waitingAdmission.subscription] },
    conditionEntries: [],
    verdicts: [
      Verdict.Waiting({ admission: waitingAdmission, reason: "Blocked by #7", readAtMillis: 5_000 }),
    ],
  },
  {
    name: "done when its Workflow processed the revision",
    facts: { ...facts, view: viewOf({ [workflowId]: event.revision }) },
    conditionEntries: [],
    verdicts: [Verdict.Done({ admission, gate: CoordinationGate.Quiet() })],
  },
  {
    name: "not matching when its Workflow is not enabled",
    facts: { ...facts, enabled: new Set() },
    conditionEntries: [],
    verdicts: [Verdict.NotMatching({ admission })],
  },
  {
    name: "ready on the pull request of the latest stack selection of the item",
    facts: { ...facts, stackSelection: stackedOnAdmission(12, "5").event.stackSelection },
    conditionEntries: [],
    verdicts: [Verdict.Ready({ admission: stackedOnAdmission(12, "5"), actedOn: false })],
  },
  {
    name: "ready on the pull request of its live read when the record names a different one",
    facts: {
      ...facts,
      stackSelection: stackedOnAdmission(12, "5").event.stackSelection,
      view: viewOf({}, recorded),
    },
    conditionEntries: [],
    verdicts: [Verdict.Ready({ admission: stackedOnAdmission(12, "5"), actedOn: false })],
  },
  {
    name: "ready from a held Condition state that a subscription addresses",
    facts: { ...facts, stored: [], conditions: [event] },
    conditionEntries: [event.entry],
    verdicts: [
      Verdict.Ready({ admission: { ...admission, lineage: admittedLineage(event) }, actedOn: false }),
    ],
  },
];

const revisionsOf = (ready: ReadonlyArray<TriggerAdmission>) =>
  ready.map(({ event: { revision } }) => revision);

const histogramOf = (snapshots: ReadonlyArray<Metric.Metric.Snapshot>, id: string) =>
  snapshots
    .flatMap((snapshot) => (snapshot.id === id && snapshot.type === "Histogram" ? [snapshot.state] : []))
    .reduce((total, { count, sum }) => ({ count: total.count + count, sum: total.sum + sum }), {
      count: 0,
      sum: 0,
    });

const readyDurationsOf = (snapshots: ReadonlyArray<Metric.Metric.Snapshot>) => ({
  change: histogramOf(snapshots, "cogwork_trigger_observation_change_to_ready_duration"),
  revision: histogramOf(snapshots, "cogwork_trigger_observation_revision_to_ready_duration"),
});

const countingReads = (base: CoordinationService, reads: Ref.Ref<number>, firstRead = Effect.void) =>
  ({
    ...base,
    read: (ref) =>
      Ref.updateAndGet(reads, (count) => count + 1).pipe(
        Effect.tap((count) => (count === 1 ? firstRead : Effect.void)),
        Effect.andThen(base.read(ref)),
      ),
  }) satisfies CoordinationService;

layer(NodeServices.layer)((it) => {
  for (const decision of decisionCases) {
    it(`decides an item ${decision.name}`, () => {
      const decided = decideItem(decision.facts, {
        conditionEntries: new Set(decision.conditionEntries),
        filterNames: new Map(),
      });

      assert.deepStrictEqual(decided.verdicts, decision.verdicts);
    });
  }

  it.effect("does not decide an unchanged item again, nor read its Coordination view again", () =>
    Effect.gen(function* () {
      const store = yield* makeMemoryTriggerObservationStore;
      yield* store.putAll([admission]);
      const reads = yield* Ref.make(0);
      const base = coordinationService(
        store.processed,
        yield* Ref.make(0),
        yield* Ref.make<string | null>(null),
      );
      const { observation } = yield* makeWorkspaceObservation({
        store,
        coordination: countingReads(base, reads),
      });
      assert.deepStrictEqual(revisionsOf(yield* observation.eligible), [event.revision]);
      yield* observation.queue;
      assert.deepStrictEqual(revisionsOf(yield* observation.eligible), [event.revision]);

      assert.strictEqual(yield* Ref.get(reads), 1);
    }).pipe(Effect.scoped),
  );

  it.effect("decides an item again when the engine writes its Coordination", () =>
    Effect.gen(function* () {
      const store = yield* makeMemoryTriggerObservationStore;
      yield* store.putAll([admission]);
      const handbacks = yield* Ref.make<ReadonlyArray<HandbackRecord>>([]);
      const read = () =>
        Effect.map(Ref.get(handbacks), (recorded) =>
          fold(
            {
              claim: null,
              attempts: [],
              handbacks: recorded,
              parks: [
                ParkRecord.make({
                  reason: ParkReason.cases.Stuck.make({ summary: "needs a person" }),
                  atMillis: 1,
                }),
              ],
              revision: { observed: event.revision, processed: {} },
            },
            "cogwork",
            0,
          ),
        );
      const base = coordinationService(
        store.processed,
        yield* Ref.make(0),
        yield* Ref.make<string | null>(null),
      );
      const coordination = yield* withWriteSignals(
        Effect.succeed({
          ...base,
          read,
          handBack: (_ref, { by }) =>
            Ref.update(handbacks, (current) => [...current, { by, note: null, atMillis: 2 }]).pipe(
              Effect.andThen(read()),
            ),
        } satisfies CoordinationService),
      );
      const { observation } = yield* makeWorkspaceObservation({ store, coordination });
      assert.deepStrictEqual(revisionsOf(yield* observation.eligible), []);

      yield* coordination.handBack(event.key, { by: "owner" });
      yield* TestClock.adjust("1 second");

      assert.deepStrictEqual(revisionsOf(yield* observation.eligible), [event.revision]);
    }).pipe(Effect.provide(coordinationWritesLayer), Effect.scoped),
  );

  it.effect("decides an item once more after ten changes arrive while it is decided", () =>
    Effect.gen(function* () {
      const reads = yield* Ref.make(0);
      const release = yield* Deferred.make<void>();
      const base = coordinationService(
        Effect.succeed([]),
        yield* Ref.make(0),
        yield* Ref.make<string | null>(null),
      );
      const { scripted } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
        coordination: countingReads(base, reads, Deferred.await(release)),
      });
      const issue = labelledIssueEvent(WorkItemId.make("#1"), 1_500);
      yield* scripted.emit(conditionStateOf(issue));
      yield* TestClock.adjust("1 second");

      yield* Effect.forEach(
        Array.from({ length: 10 }, (_, index) => `Blocked by #${index + 10}`),
        (reason) => scripted.emit(conditionStateOf(issue, notBlockedVerdict(false, reason))),
        { concurrency: 1, discard: true },
      );
      yield* TestClock.adjust("1 second");
      yield* Deferred.succeed(release, undefined);
      yield* TestClock.adjust("1 second");

      assert.strictEqual(yield* Ref.get(reads), 2);
    }).pipe(Effect.scoped),
  );

  it.effect("records a span for each decision and the time from a change to ready", () =>
    Effect.gen(function* () {
      const spans = yield* RecordedSpans;
      const before = readyDurationsOf(yield* Metric.snapshot);
      const { scripted } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
      });
      const issue = conditionStateOf(
        labelledIssueEvent(WorkItemId.make("#1"), 1_500),
        notBlockedVerdict(true),
      );

      yield* scripted.emit(issue);
      yield* TestClock.adjust("1 second");
      yield* scripted.emit({ ...issue, priority: "urgent" });
      yield* TestClock.adjust("1 second");

      assert.strictEqual(spans.filter(({ name }) => name === "TriggerObservation.decide").length, 2);
      assert.strictEqual(readyDurationsOf(yield* Metric.snapshot).change.count - before.change.count, 1);
    }).pipe(Effect.provide(RecordedSpans.tracerLayer), Effect.scoped),
  );

  it.effect("records nothing while an item waits, then the time from its source revision to ready", () =>
    Effect.gen(function* () {
      const before = readyDurationsOf(yield* Metric.snapshot);
      const { scripted } = yield* makeWorkspaceObservation({
        document: yield* notBlockedLabelDocument(issueHasLabelKey),
        source: github,
      });
      const issue = labelledIssueEvent(WorkItemId.make("#1"), yield* Clock.currentTimeMillis);
      yield* TestClock.adjust("27 minutes");

      yield* scripted.emit(conditionStateOf(issue, notBlockedVerdict(false, "Blocked by #7")));
      yield* TestClock.adjust("1 second");
      const waiting = readyDurationsOf(yield* Metric.snapshot);
      assert.strictEqual(waiting.revision.count - before.revision.count, 0);

      yield* scripted.emit(conditionStateOf(issue, notBlockedVerdict(true)));
      yield* TestClock.adjust("1 second");
      const ready = readyDurationsOf(yield* Metric.snapshot);
      assert.strictEqual(ready.revision.count - waiting.revision.count, 1);
      assert.strictEqual(ready.revision.sum - waiting.revision.sum, 27 * 60_000 + 1_000);
      assert.strictEqual(ready.change.count - waiting.change.count, 1);
      assert.strictEqual(ready.change.sum - waiting.change.sum, 0);
    }).pipe(Effect.scoped),
  );
});
