import { DaemonRpcs, localOwner, Principal, PrincipalMiddleware } from "@cogwork/contracts";
import * as Cause from "effect/Cause";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Ref from "effect/Ref";
import * as References from "effect/References";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as RpcServer from "effect/rpc/RpcServer";
import * as Schedule from "effect/Schedule";

import { ControlStore, setConnectionReadOnly } from "./control-store";
import { type ControlStoreBootError, DaemonLock, daemonLockLayer } from "./control-store-boot";
import type { ActiveClaim } from "./coordination";
import { checkStackedOnPullRequests } from "./coordination-stacked-on";
import { recoverCrashedRuns, sweepUnheldClaims } from "./crash-recovery";
import { engineLayer, type HostAdapters } from "./daemon-engine";
import { handlersLayer } from "./daemon-handlers";
import { DaemonEventPublisher } from "./event-publisher";
import { PerformanceHealthSource } from "./performance-health-source";
import { reportDaemonProcessHealth } from "./performance-metrics";
import { PerformanceRegressionSensor } from "./performance-regression-sensor";
import { RequestCaller } from "./request-budget";
import { type DrainOptions, Scheduler } from "./scheduler";
import { WorkflowRun } from "./workflow-run";
import { maintainWorktrees } from "./worktree-maintenance";

export const serializationLayer = RpcSerialization.layerNdjson;

export const principalMiddlewareLayer = Layer.succeed(PrincipalMiddleware)(
  PrincipalMiddleware.of((effect) => Effect.provideService(effect, Principal, localOwner)),
);

export const serverLayer = <E, R>(adapters: HostAdapters<E, R>) =>
  RpcServer.layer(DaemonRpcs).pipe(
    Layer.provide(handlersLayer),
    Layer.provide(Layer.succeed(RequestCaller, "run-critical")),
    Layer.provide(principalMiddlewareLayer),
    Layer.provide(adapters.transport),
    Layer.provide(serializationLayer),
    Layer.provideMerge(engineLayer(adapters)),
    Layer.provide(FetchHttpClient.layer),
    Layer.provideMerge(daemonLockLayer(adapters.controlStorePath)),
  );

const continueAfterHeartbeatFailure = <A, E, R>(effect: Effect.Effect<A, E, R>, message: string) =>
  Effect.catchCauseIf(
    effect,
    (cause) => !Cause.hasInterruptsOnly(cause),
    (cause) => Effect.logError(message, { cause }),
  );

const dispatchOnChange = Effect.fn("Daemon.dispatchOnChange")(function* () {
  const scheduler = yield* Scheduler;
  const publisher = yield* DaemonEventPublisher;
  return yield* scheduler.dispatchOnChange(
    continueAfterHeartbeatFailure(
      publisher.publishScheduler().pipe(Effect.andThen(publisher.publishQueue())),
      "Scheduler picture publish failed",
    ),
  );
});

const maintenanceTick = Effect.fn("Daemon.maintenanceHeartbeat")(
  function* (unheldClaims: Ref.Ref<ReadonlyArray<ActiveClaim>>) {
    yield* continueAfterHeartbeatFailure(sweepUnheldClaims(unheldClaims), "unheld Claim sweep failed");
    const publisher = yield* DaemonEventPublisher;
    yield* publisher.publishWorkspaces();
    yield* continueAfterHeartbeatFailure(
      (yield* WorkflowRun).refreshReviewPlans(),
      "review plan refresh failed",
    );
    yield* maintainWorktrees();
  },
  Effect.provideService(RequestCaller, "maintenance"),
);

const stackedOnHeartbeat = (pollIntervalMillis: number) =>
  continueAfterHeartbeatFailure(checkStackedOnPullRequests(), "stacked-on pull request check failed").pipe(
    Effect.repeat(Schedule.spaced(pollIntervalMillis)),
    Effect.provideService(RequestCaller, "maintenance"),
  );

const maintenanceHeartbeat = (pollIntervalMillis: number) =>
  Effect.flatMap(Ref.make<ReadonlyArray<ActiveClaim>>([]), (unheldClaims) =>
    continueAfterHeartbeatFailure(maintenanceTick(unheldClaims), "maintenance heartbeat failed").pipe(
      Effect.repeat(Schedule.spaced(pollIntervalMillis)),
    ),
  );

const performanceRegressionTick = Effect.fn("Daemon.performanceRegressionHeartbeat")(function* () {
  const source = yield* PerformanceHealthSource;
  const sensor = yield* PerformanceRegressionSensor;
  yield* sensor.observe(yield* source.snapshot);
});

const performanceRegressionHeartbeat = () =>
  continueAfterHeartbeatFailure(performanceRegressionTick(), "performance regression heartbeat failed").pipe(
    Effect.repeat(Schedule.spaced("10 seconds")),
    Effect.provideService(References.TracerEnabled, false),
  );

export interface HeartbeatOptions {
  readonly pollIntervalMillis: number;
  readonly drain: DrainOptions;
}

const activeHeartbeats = (options: HeartbeatOptions) =>
  continueAfterHeartbeatFailure(recoverCrashedRuns(), "crashed Run recovery failed").pipe(
    Effect.andThen(() =>
      Effect.all(
        [
          maintenanceHeartbeat(options.pollIntervalMillis),
          stackedOnHeartbeat(options.pollIntervalMillis),
          dispatchOnChange(),
        ],
        { concurrency: "unbounded" },
      ),
    ),
    Effect.onInterrupt(() => Effect.flatMap(Scheduler, (scheduler) => scheduler.drain(options.drain))),
  );

const awaitHeartbeatInterruption = () => Deferred.make<never>().pipe(Effect.flatMap(Deferred.await));

const operationalHeartbeats = (options: HeartbeatOptions) =>
  Effect.flatMap(ControlStore, (controlStore) =>
    controlStore.health === "unavailable" ? awaitHeartbeatInterruption() : activeHeartbeats(options),
  );

const readOnlyOnLoss = (lost: Effect.Effect<never, ControlStoreBootError>) =>
  lost.pipe(
    Effect.tapError(() =>
      continueAfterHeartbeatFailure(
        setConnectionReadOnly(),
        "Control store connection did not become read-only",
      ),
    ),
    Effect.forkChild({ startImmediately: true }),
  );

export const heartbeats = (options: HeartbeatOptions) =>
  Effect.gen(function* () {
    const lost = Fiber.join(yield* readOnlyOnLoss((yield* DaemonLock).lost));
    const drain = {
      ...options.drain,
      abort: options.drain.abort.pipe(Effect.raceFirst(lost), Effect.ignore),
    };
    return yield* Effect.all(
      [
        operationalHeartbeats({ ...options, drain }),
        reportDaemonProcessHealth,
        performanceRegressionHeartbeat(),
      ],
      { concurrency: "unbounded" },
    ).pipe(Effect.raceFirst(lost));
  });
