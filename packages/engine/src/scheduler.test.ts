import { IssueTrackerType, keyOf, WorkItemRef, WorkspaceConfig, WorkspaceId } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Arr from "effect/Array";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as TestClock from "effect/testing/TestClock";

import type { RegistryState } from "./projector";
import { schedulerStatsOf } from "./read-model";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { RunLedger, type RunLedgerService } from "./run-ledger";
import { record, layerMemory as runLedgerLayer } from "./run-ledger-fixtures";
import { Scheduler, type SchedulerConfig, layer as schedulerLayer } from "./scheduler";
import { StackSelection } from "./stack-selection";
import { TriggerObservation } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { WorkflowRun, type WorkflowRunOutcome } from "./workflow-run";
import { admission } from "./workflow-run-admissions-fixtures";
import { workflow } from "./workflow-run-documents-fixtures";

const runsInFlight = Metric.gauge("cogwork_scheduler_runs_in_flight", {
  description: "Runs currently executing across all workflows.",
});

const workspaceId = WorkspaceId.make("web");
const registry: RegistryState = {
  workspaces: [
    {
      source: "test",
      contributions: [],
      config: WorkspaceConfig.make({
        id: workspaceId,
        displayName: "Test workspace",
        checkoutPath: "/repos/web",
        issueTracker: { type: IssueTrackerType.make("github"), connectionId: "unbound" },
        linearHistory: false,
      }),
    },
  ],
  failures: [],
};
const config = { globalLimit: 4, perWorkspaceLimit: 10, dailyBudget: 50 };

const admissionAt = (instantMillis: number): TriggerAdmission => ({
  ...admission,
  event: {
    ...admission.event,
    key: WorkItemRef.cases.ScheduleInstant.make({ workflow, instantMillis }),
    revision: String(instantMillis),
    workspace: workspaceId,
  },
});

class JobGates extends Context.Service<
  JobGates,
  { readonly started: Deferred.Deferred<void>; readonly release: Deferred.Deferred<void> }
>()("@cogwork/engine/scheduler.test/JobGates") {
  static readonly layer = Layer.effect(
    JobGates,
    Effect.all({ started: Deferred.make<void>(), release: Deferred.make<void>() }, { concurrency: 1 }),
  );
}

type Job = (
  gates: JobGates["Service"],
  runStarted: Effect.Effect<void>,
  ledger: RunLedgerService,
) => Effect.Effect<WorkflowRunOutcome>;

const recheckWaits: Job = (gates) => Deferred.await(gates.release).pipe(Effect.map(() => "waiting" as const));

const runStarts: Job = (gates, runStarted, ledger) =>
  Effect.flatMap(Clock.currentTimeMillis, (nowMillis) =>
    ledger.insertRun(record(`started-at-${nowMillis}`, nowMillis)),
  ).pipe(
    Effect.andThen(runStarted),
    Effect.andThen(Deferred.succeed(gates.started, undefined)),
    Effect.andThen(Deferred.await(gates.release)),
    Effect.map(() => "completed" as const),
  );

const crashesBeforeItsRun: Job = () => Effect.die(new Error("the job crashed"));

const inFlightLayer = (admissions: ReadonlyArray<TriggerAdmission>, job: Job) =>
  schedulerLayer(config).pipe(
    Layer.provide([
      Layer.succeed(WorkspaceRegistry, readOnlyRegistry(registry)),
      Layer.mock(TriggerObservation, {
        eligible: Exit.succeed(admissions),
        changes: Stream.never,
        catalog: [],
      }),
      Layer.unwrap(
        Effect.gen(function* () {
          const gates = yield* JobGates;
          const ledger = yield* RunLedger;
          return Layer.mock(WorkflowRun, {
            execute: (_admission, runStarted = Effect.void) => job(gates, runStarted, ledger),
          });
        }),
      ),
    ]),
    Layer.provideMerge(Layer.merge(JobGates.layer, runLedgerLayer)),
  );

const reportedLoad = Effect.fn("SchedulerTest.reportedLoad")(function* () {
  const stats = schedulerStatsOf(registry, config, yield* (yield* Scheduler).stats);
  return {
    inFlight: stats.globalInFlight,
    workspaceInFlight: stats.perWorkspace[0]?.inFlight,
    dailyBudgetUsed: stats.dailyBudgetUsed,
    runsInFlightMetric: (yield* Metric.value(runsInFlight)).value,
  };
});

describe("Scheduler in-flight count", () => {
  it.effect("does not count a reservation whose recheck returns waiting", () =>
    Effect.gen(function* () {
      const scheduler = yield* Scheduler;
      const gates = yield* JobGates;
      const idle = { inFlight: 0, workspaceInFlight: 0, dailyBudgetUsed: 0, runsInFlightMetric: 0 };

      assert.strictEqual(yield* scheduler.tick(), 4);
      assert.deepStrictEqual(yield* reportedLoad(), idle);
      assert.strictEqual(yield* scheduler.tick(), 0);

      yield* Deferred.succeed(gates.release, undefined);
      yield* scheduler.awaitIdle;
      assert.deepStrictEqual(yield* reportedLoad(), idle);
    }).pipe(Effect.provide(inFlightLayer([1, 2, 3, 4, 5].map(admissionAt), recheckWaits))),
  );

  it.effect("counts a Run from its start until it ends", () =>
    Effect.gen(function* () {
      const scheduler = yield* Scheduler;
      const gates = yield* JobGates;

      assert.strictEqual(yield* scheduler.tick(), 1);
      yield* Deferred.await(gates.started);
      assert.deepStrictEqual(yield* reportedLoad(), {
        inFlight: 1,
        workspaceInFlight: 1,
        dailyBudgetUsed: 1,
        runsInFlightMetric: 1,
      });

      yield* Deferred.succeed(gates.release, undefined);
      yield* scheduler.awaitIdle;
      assert.deepStrictEqual(yield* reportedLoad(), {
        inFlight: 0,
        workspaceInFlight: 0,
        dailyBudgetUsed: 1,
        runsInFlightMetric: 0,
      });
    }).pipe(Effect.provide(inFlightLayer([admissionAt(1)], runStarts))),
  );
});

const dayMillis = Duration.toMillis(Duration.days(1));
const recheckInterval = Duration.minutes(1);

describe("Scheduler daily budget", () => {
  it.effect(
    "charges no Run for a job that crashes before its Run starts, and waits before it tries again",
    () =>
      Effect.gen(function* () {
        const scheduler = yield* Scheduler;

        assert.strictEqual(yield* scheduler.tick(), 1);
        yield* scheduler.awaitIdle;
        assert.strictEqual(yield* scheduler.tick(), 0);
        assert.strictEqual((yield* reportedLoad()).dailyBudgetUsed, 0);

        yield* TestClock.adjust(recheckInterval);
        assert.strictEqual(yield* scheduler.tick(), 1);
      }).pipe(Effect.provide(inFlightLayer([admissionAt(1)], crashesBeforeItsRun))),
  );

  it.effect(
    "charges the Runs that the Run ledger holds for the UTC day, and starts no Run at the limit",
    () =>
      Effect.gen(function* () {
        const scheduler = yield* Scheduler;
        const ledger = yield* RunLedger;
        const gates = yield* JobGates;
        yield* TestClock.adjust("36 hours");
        yield* ledger.insertRun(record("yesterday", dayMillis - 1));
        yield* Effect.forEach(
          Array.from({ length: config.dailyBudget - 1 }, (_, index) =>
            record(`today-${index}`, dayMillis + index),
          ),
          ledger.insertRun,
          { concurrency: 1, discard: true },
        );

        assert.strictEqual(yield* scheduler.tick(), 1);
        yield* Deferred.await(gates.started);
        assert.strictEqual((yield* reportedLoad()).dailyBudgetUsed, config.dailyBudget);
        assert.strictEqual(yield* scheduler.tick(), 0);
        assert.strictEqual((yield* reportedLoad()).dailyBudgetUsed, config.dailyBudget);

        yield* Deferred.succeed(gates.release, undefined);
        yield* scheduler.awaitIdle;
      }).pipe(Effect.provide(inFlightLayer([admissionAt(1), admissionAt(2)], runStarts))),
  );
});

class Dispatches extends Context.Service<
  Dispatches,
  { readonly starts: Queue.Queue<string>; readonly release: Deferred.Deferred<void> }
>()("@cogwork/engine/scheduler.test/Dispatches") {
  static readonly layer = Layer.effect(
    Dispatches,
    Effect.all({ starts: Queue.unbounded<string>(), release: Deferred.make<void>() }, { concurrency: 1 }),
  );
}

const holdUntilRelease =
  ({ starts, release }: Dispatches["Service"], finish: Effect.Effect<WorkflowRunOutcome>) =>
  (admission: TriggerAdmission, runStarted: Effect.Effect<void> = Effect.void) =>
    Queue.offer(starts, keyOf(admission.event.key)).pipe(
      Effect.andThen(runStarted),
      Effect.andThen(Deferred.await(release)),
      Effect.andThen(finish),
    );

const dispatchLayer = (
  limits: SchedulerConfig,
  admissions: ReadonlyArray<TriggerAdmission>,
  finish: Effect.Effect<WorkflowRunOutcome>,
) =>
  schedulerLayer(limits).pipe(
    Layer.provide([
      Layer.succeed(WorkspaceRegistry, readOnlyRegistry(registry)),
      Layer.mock(TriggerObservation, {
        eligible: Exit.succeed(admissions),
        changes: Stream.never,
        catalog: [],
      }),
      Layer.unwrap(
        Effect.gen(function* () {
          return Layer.mock(WorkflowRun, { execute: holdUntilRelease(yield* Dispatches, finish) });
        }),
      ),
    ]),
    Layer.provideMerge(Layer.merge(Dispatches.layer, runLedgerLayer)),
  );

const dispatchOnChange = Effect.fn("SchedulerTest.dispatchOnChange")(function* () {
  yield* (yield* Scheduler).dispatchOnChange(Effect.void).pipe(Effect.forkScoped);
});

const startAfter = Effect.fn("SchedulerTest.startAfter")(function* (elapsed: Duration.Input) {
  const { starts } = yield* Dispatches;
  yield* TestClock.adjust(elapsed);
  return yield* Queue.take(starts).pipe(Effect.timeoutOption("500 millis"), TestClock.withLive);
});

const releaseJobs = Effect.fn("SchedulerTest.releaseJobs")(function* () {
  yield* Deferred.succeed((yield* Dispatches).release, undefined);
});

const first = admissionAt(1);
const second = admissionAt(2);
const itemOf = (admission: TriggerAdmission) => Option.some(keyOf(admission.event.key));

describe("Scheduler dispatch on change", () => {
  it.effect("starts the next ready item when a Run ends, without waiting for a tick", () =>
    Effect.gen(function* () {
      yield* dispatchOnChange();
      assert.deepStrictEqual(yield* startAfter(Duration.zero), itemOf(first));
      assert.deepStrictEqual(yield* startAfter(Duration.zero), Option.none());

      yield* releaseJobs();

      assert.deepStrictEqual(yield* startAfter(Duration.zero), itemOf(second));
    }).pipe(
      Effect.provide(
        dispatchLayer({ ...config, globalLimit: 1 }, [first, second], Effect.succeed("completed")),
      ),
    ),
  );

  it.effect.each([
    {
      change: "the pause ends",
      limits: { ...config, startPaused: true },
      act: Effect.flatMap(Scheduler, (scheduler) => scheduler.setScheduling("running")),
    },
    {
      change: "the global limit rises",
      limits: { ...config, globalLimit: 0 },
      act: Effect.flatMap(Scheduler, (scheduler) =>
        scheduler.setLimit({ key: "global-concurrency", value: 1, expectedRevision: 0 }),
      ),
    },
  ])("starts ready work at once when $change", ({ limits, act }) =>
    Effect.gen(function* () {
      yield* dispatchOnChange();
      assert.deepStrictEqual(yield* startAfter(Duration.zero), Option.none());

      yield* act;

      assert.deepStrictEqual(yield* startAfter(Duration.zero), itemOf(first));
    }).pipe(Effect.provide(dispatchLayer(limits, [first], Effect.succeed("completed")))),
  );

  it.effect.each([
    { job: "returned waiting", finish: Effect.succeed("waiting" as const), deferral: recheckInterval },
    { job: "crashed", finish: Effect.die(new Error("the job crashed")), deferral: recheckInterval },
    { job: "returned retry", finish: Effect.succeed("retry" as const), deferral: Duration.seconds(5) },
  ])("offers an item whose job $job again only when its deferral falls due", ({ finish, deferral }) =>
    Effect.gen(function* () {
      yield* releaseJobs();
      yield* dispatchOnChange();
      assert.deepStrictEqual(yield* startAfter(Duration.zero), itemOf(first));

      assert.deepStrictEqual(
        yield* startAfter(Duration.subtract(deferral, Duration.seconds(1))),
        Option.none(),
      );

      assert.deepStrictEqual(yield* startAfter("1 second"), itemOf(first));
    }).pipe(Effect.provide(dispatchLayer(config, [first], finish))),
  );
});

const stackedOn = (admission: TriggerAdmission, pullRequest: number): TriggerAdmission => ({
  ...admission,
  event: {
    ...admission.event,
    stackSelection: StackSelection.cases.StackedOn.make({ pullRequest, headBranch: "1-below", stack: null }),
  },
});
const onBaseBranch = (admission: TriggerAdmission): TriggerAdmission => ({
  ...admission,
  event: { ...admission.event, stackSelection: StackSelection.cases.BaseBranch.make({ branch: "main" }) },
});
const startsNow = (expected: number) =>
  Effect.forEach(Array.from({ length: expected + 1 }), () => startAfter(Duration.zero), {
    concurrency: 1,
  }).pipe(Effect.map(Arr.getSomes));

describe("Scheduler, items stacked on a pull request", () => {
  it.effect("starts one Run for each pull request, and the next item on it when that Run ends", () =>
    Effect.gen(function* () {
      yield* dispatchOnChange();
      assert.deepStrictEqual(yield* startsNow(1), [keyOf(first.event.key)]);

      yield* releaseJobs();

      assert.deepStrictEqual(yield* startsNow(1), [keyOf(second.event.key)]);
    }).pipe(
      Effect.provide(
        dispatchLayer(config, [stackedOn(first, 10), stackedOn(second, 10)], Effect.succeed("completed")),
      ),
    ),
  );

  it.effect("starts items stacked on different pull requests and items on the base branch together", () =>
    Effect.gen(function* () {
      yield* dispatchOnChange();
      assert.deepStrictEqual(
        yield* startsNow(3),
        [1, 2, 3].map((at) => keyOf(admissionAt(at).event.key)),
      );
    }).pipe(
      Effect.provide(
        dispatchLayer(
          config,
          [stackedOn(first, 10), stackedOn(second, 11), onBaseBranch(admissionAt(3))],
          Effect.succeed("completed"),
        ),
      ),
    ),
  );

  it.effect("offers an item whose live read stacked it on a different pull request again at once", () =>
    Effect.gen(function* () {
      yield* releaseJobs();
      yield* dispatchOnChange();

      assert.deepStrictEqual(yield* startAfter(Duration.zero), itemOf(first));
      assert.deepStrictEqual(yield* startAfter(Duration.zero), itemOf(first));
    }).pipe(Effect.provide(dispatchLayer(config, [stackedOn(first, 10)], Effect.succeed("restacked")))),
  );
});
