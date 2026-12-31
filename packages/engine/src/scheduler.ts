import { type ControlStore, type DaemonLimitUpdate, keyOf, type WorkspaceId } from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FiberSet from "effect/FiberSet";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Option from "effect/Option";
import * as Queue from "effect/Queue";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import { WorkspaceRegistry } from "./projects/registry-service";
import { RunLedger, type RunLedgerError } from "./run-ledger";
import { StackSelection } from "./stack-selection";
import { day } from "./time";
import { TriggerObservation } from "./triggers/trigger-observation";
import type { TriggerAdmission } from "./triggers/trigger-observation-admission";
import { WorkflowRun, type WorkflowRunOutcome } from "./workflow-run";

const runsInFlight = Metric.gauge("cogwork_scheduler_runs_in_flight", {
  description: "Runs currently executing across all workflows.",
});
const budgetUsed = Metric.gauge("cogwork_scheduler_budget_used", {
  description: "Runs that the Run ledger holds for the current UTC day.",
});
const budgetExhaustedTicks = Metric.counter("cogwork_scheduler_budget_exhausted_ticks_total", {
  description: "Scheduler ticks that found eligible work after the daily budget was exhausted.",
});
const jobOutcomes = Metric.counter("cogwork_scheduler_job_outcomes_total", {
  description: "Scheduled jobs completed by outcome.",
});
const readyToStartDuration = Metric.timer("cogwork_scheduler_ready_to_start_duration", {
  description: "Time from a dispatch first offering a ready Work item to the start of its Run.",
});
export const schedulerTickDuration = Metric.timer("cogwork_scheduler_tick_duration", {
  description: "Time to plan and dispatch one scheduler tick.",
});

export interface SchedulerConfig {
  readonly globalLimit: number;
  readonly perWorkspaceLimit: number;
  readonly dailyBudget: number;
  readonly startPaused?: boolean;
}

export const configFromControlStore = (controlStore: ControlStore): SchedulerConfig => ({
  globalLimit: controlStore.daemonLimits.globalConcurrency,
  perWorkspaceLimit: controlStore.daemonLimits.perWorkspaceConcurrency,
  dailyBudget: controlStore.daemonLimits.dailyBudget,
  startPaused: true,
});

const limitUpdates = {
  "global-concurrency": (config: SchedulerConfig, value: number) => ({ ...config, globalLimit: value }),
  "per-workspace-concurrency": (config: SchedulerConfig, value: number) => ({
    ...config,
    perWorkspaceLimit: value,
  }),
  "daily-budget": (config: SchedulerConfig, value: number) => ({ ...config, dailyBudget: value }),
} satisfies Record<DaemonLimitUpdate["key"], (config: SchedulerConfig, value: number) => SchedulerConfig>;

const applyLimit = (config: SchedulerConfig, update: DaemonLimitUpdate) =>
  limitUpdates[update.key](config, update.value);

export interface SchedulerState {
  readonly global: number;
  readonly perWorkspace: ReadonlyMap<WorkspaceId, number>;
  readonly startedRuns: ReadonlyMap<string, WorkspaceId | null>;
  readonly inflight: ReadonlySet<string>;
  readonly acted: ReadonlySet<string>;
  readonly deferred: ReadonlyMap<string, number>;
  readonly readySince: ReadonlyMap<string, number>;
  readonly budgetUsed: number;
  readonly stopping: boolean;
  readonly paused: boolean;
}

export const initialState: SchedulerState = {
  global: 0,
  perWorkspace: new Map(),
  startedRuns: new Map(),
  inflight: new Set(),
  acted: new Set(),
  deferred: new Map(),
  readySince: new Map(),
  budgetUsed: 0,
  stopping: false,
  paused: false,
};

export const seedState = (config: SchedulerConfig) =>
  config.startPaused ? { ...initialState, paused: true } : initialState;

export interface DrainOptions {
  readonly graceMillis: number;
  readonly abort: Effect.Effect<void>;
}

export interface DrainOutcome {
  readonly inFlight: number;
  readonly interrupted: number;
}

interface WorkflowCandidate {
  readonly admission: TriggerAdmission;
  readonly keys: ReadonlyArray<string>;
  readonly reservationKeys: ReadonlyArray<string>;
  readonly workspace: WorkspaceId | null;
  readonly workspaceLimit: number;
}

interface ReservationDisposition {
  readonly retry: boolean;
  readonly deferral: Duration.Duration;
}

const waitingRecheckInterval = Duration.minutes(1);
const retryInterval = Duration.seconds(5);

const workflowRunDispositions = {
  completed: { retry: false, deferral: Duration.zero },
  retry: { retry: true, deferral: retryInterval },
  skipped: { retry: false, deferral: Duration.zero },
  waiting: { retry: true, deferral: waitingRecheckInterval },
} satisfies Record<WorkflowRunOutcome, ReservationDisposition>;

const crashedDisposition: ReservationDisposition = { retry: true, deferral: waitingRecheckInterval };

const workflowItemKeyFor = (admission: TriggerAdmission) => `workflow:${keyOf(admission.event.key)}`;

const encodeWorkflowKey = Schema.encodeOption(Schema.fromJsonString(Schema.Array(Schema.String)));

const workflowKeyFor = (admission: TriggerAdmission) =>
  Option.getOrElse(
    encodeWorkflowKey([
      workflowItemKeyFor(admission),
      admission.event.revision,
      admission.subscription.workflow,
      admission.subscription.trigger,
    ]),
    () => "",
  );

const stackedOnKeysFor = ({ event }: TriggerAdmission) =>
  StackSelection.guards.StackedOn(event.stackSelection)
    ? [`stacked-on:${event.workspace}:${event.stackSelection.pullRequest}`]
    : [];

const workflowCandidateOf = (admission: TriggerAdmission, workspaceLimit: number): WorkflowCandidate => ({
  admission,
  keys: [workflowKeyFor(admission)],
  reservationKeys: [workflowItemKeyFor(admission), ...stackedOnKeysFor(admission)],
  workspace: admission.event.workspace,
  workspaceLimit,
});

const reservationsWithoutRun = (state: SchedulerState) => state.global - state.startedRuns.size;

const budgetLeft = (state: SchedulerState, config: SchedulerConfig) =>
  config.dailyBudget - state.budgetUsed - reservationsWithoutRun(state);

const isOfferable = (keys: ReadonlyArray<string>, state: SchedulerState) =>
  keys.every((key) => !state.acted.has(key) && !state.deferred.has(key));

const fits = (candidate: WorkflowCandidate, state: SchedulerState, config: SchedulerConfig) => {
  const schedulerAvailable =
    !state.stopping && !state.paused && state.global < config.globalLimit && budgetLeft(state, config) > 0;
  const workspaceAvailable =
    candidate.workspace === null ||
    (state.perWorkspace.get(candidate.workspace) ?? 0) < candidate.workspaceLimit;
  const reservationAvailable = candidate.reservationKeys.every((key) => !state.inflight.has(key));
  return (
    schedulerAvailable && workspaceAvailable && isOfferable(candidate.keys, state) && reservationAvailable
  );
};

const bumped = (map: ReadonlyMap<WorkspaceId, number>, key: WorkspaceId, delta: number) => {
  const next = new Map(map);
  const value = (map.get(key) ?? 0) + delta;
  if (value <= 0) {
    next.delete(key);
    return next;
  }
  next.set(key, value);
  return next;
};

const workspaceLoad = (state: SchedulerState, candidate: WorkflowCandidate, delta: number) =>
  candidate.workspace === null ? state.perWorkspace : bumped(state.perWorkspace, candidate.workspace, delta);

const reserve = (state: SchedulerState, candidate: WorkflowCandidate) => ({
  ...state,
  global: state.global + 1,
  perWorkspace: workspaceLoad(state, candidate, 1),
  inflight: new Set([...state.inflight, ...candidate.reservationKeys]),
  acted: new Set([...state.acted, ...candidate.keys]),
});

const startRun = (state: SchedulerState, candidate: WorkflowCandidate) => ({
  ...state,
  startedRuns: new Map([
    ...state.startedRuns,
    ...candidate.keys.map((key) => [key, candidate.workspace] as const),
  ]),
  budgetUsed: state.budgetUsed + 1,
});

const release = (state: SchedulerState, candidate: WorkflowCandidate, retry: boolean) => ({
  ...state,
  global: Math.max(0, state.global - 1),
  perWorkspace: workspaceLoad(state, candidate, -1),
  startedRuns: new Map([...state.startedRuns].filter(([key]) => !candidate.keys.includes(key))),
  inflight: new Set([...state.inflight].filter((key) => !candidate.reservationKeys.includes(key))),
  acted: retry ? new Set([...state.acted].filter((key) => !candidate.keys.includes(key))) : state.acted,
});

const withDeferral = (state: SchedulerState, candidate: WorkflowCandidate, retryAtMillis: number) => ({
  ...state,
  deferred: new Map([...state.deferred, ...candidate.keys.map((key) => [key, retryAtMillis] as const)]),
});

const finishReservation = (
  state: SchedulerState,
  candidate: WorkflowCandidate,
  disposition: ReservationDisposition,
  nowMillis: number,
) => {
  const released = release(state, candidate, disposition.retry);
  if (Duration.isZero(disposition.deferral)) return released;
  return withDeferral(released, candidate, nowMillis + Duration.toMillis(disposition.deferral));
};

const correlationOf = ({ admission }: WorkflowCandidate) => ({
  workflow: admission.subscription.workflow,
  item: keyOf(admission.event.key),
  operation: admission.subscription.operation,
});

const utcDayStart = (millis: number) => millis - (millis % Duration.toMillis(day));

const nextDispatchMillis = (state: SchedulerState, nowMillis: number) =>
  state.deferred
    .values()
    .reduce(
      (earliest, retryAtMillis) => Math.min(earliest, retryAtMillis),
      utcDayStart(nowMillis) + Duration.toMillis(day),
    );

const readySinceOf = (
  state: SchedulerState,
  candidates: ReadonlyArray<WorkflowCandidate>,
  nowMillis: number,
) =>
  new Map(
    candidates
      .filter(({ keys }) => isOfferable(keys, state))
      .flatMap(({ keys }) => keys.map((key) => [key, state.readySince.get(key) ?? nowMillis] as const)),
  );

const refreshed = (
  state: SchedulerState,
  nowMillis: number,
  candidates: ReadonlyArray<WorkflowCandidate>,
  launchedToday: number,
) => {
  const live = new Set([...candidates.flatMap(({ keys }) => keys), ...state.inflight]);
  const pruned = {
    ...state,
    budgetUsed: launchedToday,
    acted: new Set([...state.acted].filter((key) => live.has(key))),
    deferred: new Map(
      [...state.deferred].filter(([key, retryAtMillis]) => live.has(key) && retryAtMillis > nowMillis),
    ),
  };
  return { ...pruned, readySince: readySinceOf(pruned, candidates, nowMillis) };
};

const readyAtOf = (state: SchedulerState, candidate: WorkflowCandidate, nowMillis: number) =>
  Math.min(nowMillis, ...candidate.keys.map((key) => state.readySince.get(key) ?? nowMillis));

const updateStateMetrics = (state: SchedulerState) =>
  Effect.all(
    [Metric.update(runsInFlight, state.startedRuns.size), Metric.update(budgetUsed, state.budgetUsed)],
    { discard: true, concurrency: 1 },
  );

const jobOutcome = <A, E>(exit: Exit.Exit<A, E>) => {
  if (Exit.isSuccess(exit)) return "success";
  return Cause.hasInterruptsOnly(exit.cause) ? "interrupt" : "failure";
};

const recordJobOutcome = <A, E>(exit: Exit.Exit<A, E>) =>
  Metric.update(Metric.withAttributes(jobOutcomes, { outcome: jobOutcome(exit) }), 1);

const reservationStep =
  (candidate: WorkflowCandidate, config: SchedulerConfig) =>
  (
    state: SchedulerState,
  ): readonly [{ readonly reserved: boolean; readonly state: SchedulerState }, SchedulerState] => {
    if (!fits(candidate, state, config)) return [{ reserved: false, state }, state];
    const next = reserve(state, candidate);
    return [{ reserved: true, state: next }, next];
  };

export const make = (config: SchedulerConfig) =>
  Effect.gen(function* () {
    const registry = yield* WorkspaceRegistry;
    const ledger = yield* RunLedger;
    const triggerObservation = yield* TriggerObservation;
    const workflowRun = yield* WorkflowRun;
    const jobs = yield* FiberSet.make<void>();
    const stateRef = yield* Ref.make(seedState(config));
    const stateMetricsGate = Semaphore.makeUnsafe(1);
    const configRef = yield* Ref.make(config);
    const startedAtMillis = yield* Clock.currentTimeMillis;
    const changed = yield* Queue.sliding<void>(1);
    const wake = Queue.offer(changed, undefined).pipe(Effect.asVoid);
    yield* Stream.runForEach(triggerObservation.changes, () => wake).pipe(Effect.forkScoped);

    const updateState = (next: (state: SchedulerState) => SchedulerState) =>
      stateMetricsGate.withPermit(Ref.updateAndGet(stateRef, next).pipe(Effect.flatMap(updateStateMetrics)));

    const recordRunStart = (candidate: WorkflowCandidate, readyAtMillis: number) =>
      updateState((state) => startRun(state, candidate)).pipe(
        Effect.andThen(Clock.currentTimeMillis),
        Effect.flatMap((nowMillis) =>
          Metric.update(readyToStartDuration, Duration.millis(nowMillis - readyAtMillis)),
        ),
        Effect.andThen(wake),
      );

    const settleReservation = (
      candidate: WorkflowCandidate,
      dispositionRef: Ref.Ref<ReservationDisposition>,
    ) =>
      Effect.all([Ref.get(dispositionRef), Clock.currentTimeMillis], { concurrency: 1 }).pipe(
        Effect.flatMap(([disposition, nowMillis]) =>
          updateState((state) => finishReservation(state, candidate, disposition, nowMillis)),
        ),
        Effect.andThen(wake),
      );

    const runWorkflow = (candidate: WorkflowCandidate, readyAtMillis: number) =>
      Effect.flatMap(Ref.make<ReservationDisposition>(crashedDisposition), (dispositionRef) =>
        workflowRun.execute(candidate.admission, recordRunStart(candidate, readyAtMillis)).pipe(
          Effect.map((outcome) => workflowRunDispositions[outcome]),
          Effect.tap((disposition) => Ref.set(dispositionRef, disposition)),
          Effect.asVoid,
          Effect.onExit(recordJobOutcome),
          Effect.catchCauseIf(
            (cause) => !Cause.hasInterruptsOnly(cause),
            (cause) => Effect.logWarning("scheduled job crashed", cause),
          ),
          Effect.ensuring(settleReservation(candidate, dispositionRef)),
          Effect.annotateLogs(correlationOf(candidate)),
        ),
      );

    const lastCountAfterWarning = (error: RunLedgerError) =>
      Effect.logWarning("the Run ledger did not count the day's Runs; the last count stays", {
        message: error.message,
      }).pipe(
        Effect.andThen(Ref.get(stateRef)),
        Effect.map(({ budgetUsed }) => budgetUsed),
      );

    const launchedToday = Effect.fn("Scheduler.launchedToday")((nowMillis: number) =>
      ledger
        .launchedRunsSince(utcDayStart(nowMillis))
        .pipe(Effect.catchTag("RunLedgerError", lastCountAfterWarning)),
    );

    const reserveIfFits = Effect.fn("Scheduler.reserveIfFits")(
      (candidate: WorkflowCandidate, config: SchedulerConfig) =>
        stateMetricsGate.withPermit(
          Ref.modify(stateRef, reservationStep(candidate, config)).pipe(
            Effect.tap(({ state }) => updateStateMetrics(state)),
            Effect.map(({ reserved }) => reserved),
          ),
        ),
    );

    const start = Effect.fn("Scheduler.start")(function* (
      candidate: WorkflowCandidate,
      config: SchedulerConfig,
      readyAtMillis: number,
    ) {
      if (!(yield* reserveIfFits(candidate, config))) return false;
      yield* FiberSet.run(jobs, runWorkflow(candidate, readyAtMillis));
      return true;
    }, Effect.uninterruptible);

    const offer = Effect.fn("Scheduler.offer")(function* (
      candidate: WorkflowCandidate,
      config: SchedulerConfig,
      nowMillis: number,
    ) {
      const state = yield* Ref.get(stateRef);
      if (!fits(candidate, state, config)) return false;
      return yield* start(candidate, config, readyAtOf(state, candidate, nowMillis));
    });

    const tick = Effect.fn("Scheduler.tick")(function* () {
      const config = yield* Ref.get(configRef);
      const registryState = yield* registry.state;
      const workspaceLimits = new Map(
        registryState.workspaces.map(({ config: workspace, workspaceLimit }) => [
          workspace.id,
          workspaceLimit ?? config.perWorkspaceLimit,
        ]),
      );
      const candidates = (yield* triggerObservation.eligible).map((admission) =>
        workflowCandidateOf(
          admission,
          admission.event.workspace === null
            ? config.perWorkspaceLimit
            : (workspaceLimits.get(admission.event.workspace) ?? config.perWorkspaceLimit),
        ),
      );
      const nowMillis = yield* Clock.currentTimeMillis;
      yield* stateMetricsGate.withPermit(
        launchedToday(nowMillis).pipe(
          Effect.flatMap((launched) =>
            Ref.updateAndGet(stateRef, (state) => refreshed(state, nowMillis, candidates, launched)),
          ),
          Effect.flatMap(updateStateMetrics),
        ),
      );
      const started = yield* Effect.forEach(
        candidates,
        (candidate) =>
          offer(candidate, config, nowMillis).pipe(Effect.annotateLogs(correlationOf(candidate))),
        { concurrency: 1 },
      );
      const picks = started.filter(Boolean).length;
      const state = yield* Ref.get(stateRef);
      const budgetExhausted =
        !state.stopping &&
        !state.paused &&
        picks === 0 &&
        candidates.length > 0 &&
        budgetLeft(state, config) <= 0;
      if (budgetExhausted) yield* Metric.update(budgetExhaustedTicks, 1);
      return picks;
    }, Effect.trackDuration(schedulerTickDuration));

    const drain = Effect.fn("Scheduler.drain")(function* (options: DrainOptions) {
      yield* Ref.update(stateRef, (state) => ({ ...state, stopping: true }));
      const inFlight = yield* FiberSet.size(jobs);
      yield* Effect.raceAll([FiberSet.awaitEmpty(jobs), Effect.sleep(options.graceMillis), options.abort]);
      const interrupted = yield* FiberSet.size(jobs);
      const endedAtMillis = yield* Clock.currentTimeMillis;
      yield* ledger.interruptRunning(startedAtMillis, endedAtMillis);
      yield* FiberSet.clear(jobs);
      return { inFlight, interrupted } satisfies DrainOutcome;
    });

    const setScheduling = Effect.fn("Scheduler.setScheduling")((desired: "running" | "paused") =>
      Ref.update(stateRef, (state) => ({ ...state, paused: desired === "paused" })).pipe(
        Effect.andThen(wake),
      ),
    );

    const setLimit = Effect.fn("Scheduler.setLimit")((update: DaemonLimitUpdate) =>
      Ref.updateAndGet(configRef, (current) => applyLimit(current, update)).pipe(Effect.tap(wake)),
    );

    const awaitChange = Effect.fn("Scheduler.awaitChange")(function* () {
      const nowMillis = yield* Clock.currentTimeMillis;
      const dueMillis = nextDispatchMillis(yield* Ref.get(stateRef), nowMillis);
      yield* Queue.take(changed).pipe(
        Effect.timeoutOption(Duration.millis(Math.max(0, dueMillis - nowMillis))),
      );
    });

    const dispatchOnChange = <E, R>(afterDispatch: Effect.Effect<void, E, R>) =>
      tick().pipe(Effect.andThen(afterDispatch), Effect.andThen(awaitChange()), Effect.forever);

    return {
      tick,
      dispatchOnChange,
      wake,
      awaitIdle: FiberSet.awaitEmpty(jobs),
      drain,
      draining: Effect.map(Ref.get(stateRef), ({ stopping }) => stopping),
      setScheduling,
      setLimit,
      stats: Ref.get(stateRef),
      config: Ref.get(configRef),
    } as const;
  });

export class Scheduler extends Context.Service<Scheduler, Effect.Success<ReturnType<typeof make>>>()(
  "@cogwork/engine/scheduler",
) {}

export const layer = (config: SchedulerConfig) => Layer.effect(Scheduler, make(config));
