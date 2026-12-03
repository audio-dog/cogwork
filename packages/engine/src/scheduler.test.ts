import {
  IssueTrackerType,
  keyOf,
  WorkItemId,
  WorkItemRef,
  WorkspaceConfig,
  WorkspaceId,
} from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Ref from "effect/Ref";
import * as TestClock from "effect/testing/TestClock";

import { emptyRegistry, type RegistryState } from "./projector";
import { schedulerStatsOf } from "./read-model";
import { readOnlyRegistry, WorkspaceRegistry } from "./registry-service";
import { RunLedger, type RunLedgerService } from "./run-ledger";
import { record, layerMemory as runLedgerLayer } from "./run-ledger-fixtures";
import { Scheduler, layer as schedulerLayer } from "./scheduler";
import { TriggerObservation } from "./trigger-observation";
import type { TriggerAdmission } from "./trigger-observation-admission";
import { lineage, selectedEvent, subscription } from "./trigger-observation-fixtures";
import { WorkflowRun, type WorkflowRunOutcome } from "./workflow-run";
import { admission } from "./workflow-run-admissions-fixtures";
import { workflow } from "./workflow-run-documents-fixtures";

const admissionOf = (id: string): TriggerAdmission => ({
  event: {
    ...selectedEvent,
    key: { ...selectedEvent.key, id: WorkItemId.make(id) },
    revision: `issue-${id}`,
  },
  subscription,
  lineage,
});
const itemOf = (admission: TriggerAdmission) => keyOf(admission.event.key);

interface ProbeState {
  readonly declined: ReadonlySet<string>;
  readonly executions: ReadonlyArray<string>;
}

class Probe extends Context.Service<Probe, { readonly state: Ref.Ref<ProbeState> }>()(
  "@cogwork/engine/scheduler.test/Probe",
) {
  static readonly layer = Layer.effect(
    Probe,
    Effect.map(Ref.make<ProbeState>({ declined: new Set(), executions: [] }), (state) => ({ state })),
  );
}

const workflowRunStub = Layer.effect(
  WorkflowRun,
  Effect.gen(function* () {
    const { state } = yield* Probe;
    const unavailableRun = WorkflowRun.defaultValue();
    return {
      ...unavailableRun,
      execute: (admission: TriggerAdmission) =>
        Ref.modify(state, (current) => [
          current.declined.has(itemOf(admission)) ? ("waiting" as const) : ("completed" as const),
          { ...current, executions: [...current.executions, itemOf(admission)] },
        ]),
    };
  }),
);

const unavailableObservation = TriggerObservation.defaultValue();

const schedulerDependencies = (admissions: ReadonlyArray<TriggerAdmission>) =>
  Layer.mergeAll(
    workflowRunStub,
    Layer.succeed(TriggerObservation, { ...unavailableObservation, eligible: Exit.succeed(admissions) }),
    Layer.succeed(WorkspaceRegistry, readOnlyRegistry(emptyRegistry)),
    runLedgerLayer,
  ).pipe(Layer.provideMerge(Probe.layer));

const testLayer = (admissions: ReadonlyArray<TriggerAdmission>) =>
  schedulerLayer({ globalLimit: 10, perWorkspaceLimit: 4, dailyBudget: 100 }).pipe(
    Layer.provideMerge(schedulerDependencies(admissions)),
  );

const setDeclined = Effect.fn("SchedulerTest.setDeclined")(function* (declined: ReadonlySet<string>) {
  yield* Ref.update((yield* Probe).state, (current) => ({ ...current, declined }));
});

const recorded = Effect.fn("SchedulerTest.recorded")(function* () {
  return yield* Ref.get((yield* Probe).state);
});

const recheckInterval = Duration.minutes(1);
const ready = admissionOf("#5");

describe("Scheduler", () => {
  it.effect("defers a candidate whose Run returns waiting after its reservation", () =>
    Effect.gen(function* () {
      const scheduler = yield* Scheduler;
      yield* setDeclined(new Set([itemOf(ready)]));

      assert.strictEqual(yield* scheduler.tick(), 1);
      yield* scheduler.awaitIdle;
      assert.strictEqual(yield* scheduler.tick(), 0);
      assert.deepInclude(yield* scheduler.stats, { global: 0, budgetUsed: 0 });

      yield* setDeclined(new Set());
      yield* TestClock.adjust(recheckInterval);
      assert.strictEqual(yield* scheduler.tick(), 1);
      yield* scheduler.awaitIdle;

      assert.deepStrictEqual((yield* recorded()).executions, [itemOf(ready), itemOf(ready)]);
    }).pipe(Effect.provide(testLayer([ready]))),
  );
});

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
      Layer.mock(TriggerObservation, { eligible: Exit.succeed(admissions), catalog: [] }),
      Layer.unwrap(
        Effect.gen(function* () {
          const gates = yield* JobGates;
          const ledger = yield* RunLedger;
          return Layer.mock(WorkflowRun, {
            execute: (_admission, runStarted = Effect.void) => job(gates, runStarted, ledger),
            refreshReviewPlans: () => Effect.void,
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
