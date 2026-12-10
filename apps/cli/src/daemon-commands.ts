import { WorkspaceId } from "@cogwork/contracts";
import { Daemon, RegistryService } from "@cogwork/engine";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Metric from "effect/Metric";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { dataFolder } from "./data-folder";
import { installProcessProfileIpc } from "./process-profile-ipc";
import { type DaemonOptions, serverLayer } from "./rpc";
import { secondStopSignal } from "./stop-signal";
import { telemetryLayer } from "./telemetry";

const defaultPollInterval = Duration.minutes(1);
const defaultDrainGrace = Duration.minutes(5);

const pollIntervalFlag = Flag.Int("poll-interval").pipe(
  Flag.withDescription("Seconds between issue-tracker polls (higher values conserve GitHub API quota)"),
  Flag.withDefault(Duration.toSeconds(defaultPollInterval)),
);

const drainGraceFlag = Flag.Int("drain-grace").pipe(
  Flag.withDescription(
    "Seconds in-flight runs get to finish after a stop signal (a second signal ends the wait)",
  ),
  Flag.withDefault(Duration.toSeconds(defaultDrainGrace)),
);

const telemetryFlag = Flag.Literals("telemetry", ["on", "off"]).pipe(Flag.withDefault("on"));
const performanceWorkspaceFlag = Flag.String("performance-workspace").pipe(
  Flag.withDescription("Workspace that receives machine-local performance evidence"),
  Flag.optional,
);

export const daemonLayer = <A, E, R, TA, TE, TR>(
  engine: Layer.Layer<A, E, R>,
  telemetry: Layer.Layer<TA, TE, TR>,
) => engine.pipe(Layer.provideMerge(Layer.mergeAll(telemetry, Metric.enableRuntimeMetricsLayer)));

const runDaemon = Effect.fn("commands.runDaemon")(
  function* (options: DaemonOptions) {
    const registry = yield* (yield* RegistryService.WorkspaceRegistry).state;
    yield* Effect.logInfo("cogwork daemon started", {
      dataFolder: options.dataFolder.root,
      workspaces: registry.workspaces.length,
      failures: registry.failures.length,
    });
    yield* Effect.forEach(
      registry.failures,
      (failure) =>
        Effect.logWarning("workspace registration failed", {
          workspace: failure.id,
          displayName: failure.displayName,
          source: failure.source,
          message: failure.message,
        }),
      { discard: true, concurrency: 1 },
    );
    yield* installProcessProfileIpc();
    const abort = yield* secondStopSignal;
    yield* Daemon.heartbeats({
      pollIntervalMillis: options.pollIntervalMillis,
      drain: { graceMillis: options.drainGraceMillis, abort },
    });
  },
  (effect, options) =>
    effect.pipe(
      Effect.scoped,
      Effect.provide(
        daemonLayer(
          serverLayer(options),
          telemetryLayer({
            enabled: options.telemetryEnabled,
            storePath: options.dataFolder.cache.telemetryStore,
            maintenanceInterval: options.pollIntervalMillis,
          }),
        ),
      ),
    ),
);

export const daemonCommand = Command.make("daemon", {
  pollInterval: pollIntervalFlag,
  drainGrace: drainGraceFlag,
  telemetry: telemetryFlag,
  performanceWorkspace: performanceWorkspaceFlag,
}).pipe(
  Command.withHandler(({ pollInterval, drainGrace, telemetry, performanceWorkspace }) =>
    Effect.gen(function* () {
      const configuredPerformanceWorkspace = Option.isSome(performanceWorkspace)
        ? yield* Schema.decodeEffect(WorkspaceId)(performanceWorkspace.value)
        : undefined;
      yield* runDaemon({
        dataFolder: yield* dataFolder,
        pollIntervalMillis: Duration.toMillis(Duration.seconds(pollInterval)),
        drainGraceMillis: Duration.toMillis(Duration.seconds(drainGrace)),
        telemetryEnabled: telemetry === "on",
        performanceWorkspace: configuredPerformanceWorkspace,
      });
    }),
  ),
);
