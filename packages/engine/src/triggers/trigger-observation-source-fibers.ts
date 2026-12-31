import { DaemonEvent, keyOf, type TriggerSourceHealth, type WorkflowCatalogKey } from "@cogwork/contracts";
import * as EffectCause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import { DaemonEventBus } from "../daemon-event-bus";
import type { RegistryState } from "../projects/projector";
import { WorkspaceRegistry } from "../projects/registry-service";
import { Workflows } from "../workflow";
import { providerPollInterval } from "./provider-trigger-source";
import type { Admit } from "./trigger-observation-admit";
import { TriggerObservationStore } from "./trigger-observation-store";
import { fingerprintOf, sourceSubscriptions, subscriptionsOf } from "./trigger-observation-subscriptions";
import { SweepReadPort } from "./trigger-observation-sweep";
import {
  ConditionState,
  type SourceFailure,
  TriggerEvent,
  type TriggerSource,
  type TriggerSubscription,
} from "./trigger-source";

const decodeReport = Schema.decodeUnknownEffect(Schema.Union([ConditionState, TriggerEvent]));

const encodeJson = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown));

// A source reports a Condition state only when it changes, and the assignee gate runs only when one
// arrives; observing again from the start sends every state through a narrowed allowlist.
const assigneeAllowlistsOf = ({ workspaces }: RegistryState) =>
  Option.getOrThrow(
    encodeJson(workspaces.map(({ config }) => [config.id, config.issueTracker.assigneeAllowlist ?? null])),
  );

const waitForRetry = (failure: SourceFailure, connectionsChanged: Effect.Effect<void>) => {
  const retryRules = [
    { matches: failure.reason === "connection-not-ready", wait: connectionsChanged },
    { matches: failure.retryAfterMillis === null, wait: Effect.sleep(providerPollInterval) },
  ];
  return retryRules.find(({ matches }) => matches)?.wait ?? Effect.sleep(failure.retryAfterMillis ?? 0);
};

const withoutFingerprint =
  (source: TriggerSource["id"], fingerprint: string) =>
  (current: ReadonlyMap<TriggerSource["id"], string>) => {
    if (current.get(source) !== fingerprint) return current;
    const next = new Map(current);
    next.delete(source);
    return next;
  };

const workflowChanged = (event: DaemonEvent) =>
  DaemonEvent.guards.WorkflowChanged(event) || DaemonEvent.guards.WorkflowDeleted(event);

export const subscriptionsChanged = (event: DaemonEvent) =>
  workflowChanged(event) || DaemonEvent.guards.ConnectionsChanged(event);

export const make = (
  sources: ReadonlyArray<TriggerSource>,
  conditionEntries: ReadonlySet<WorkflowCatalogKey>,
  admit: Admit,
) =>
  Effect.gen(function* () {
    const workflows = yield* Workflows;
    const bus = yield* DaemonEventBus;
    const store = yield* TriggerObservationStore;
    const registry = yield* WorkspaceRegistry;
    const fibers = yield* FiberMap.make<TriggerSource["id"]>();
    const fingerprints = yield* Ref.make<ReadonlyMap<TriggerSource["id"], string>>(new Map());
    const health = yield* Ref.make<ReadonlyMap<TriggerSource["id"], TriggerSourceHealth>>(
      new Map(sources.map(({ id }) => [id, { source: id, status: "idle", message: null }])),
    );
    const refreshGate = Semaphore.makeUnsafe(1);

    const sweepReadPort = yield* SweepReadPort;

    const setHealth = (
      source: TriggerSource["id"],
      status: TriggerSourceHealth["status"],
      message: string | null,
    ) => Ref.update(health, (current) => new Map(current).set(source, { source, status, message }));

    const reportHealthOf = (source: TriggerSource) => (message: string | null) =>
      setHealth(source.id, "observing", message);

    const connectionsChanged = bus.events.pipe(
      Stream.filter(DaemonEvent.guards.ConnectionsChanged),
      Stream.take(1),
      Stream.runDrain,
    );

    const admitReport =
      (source: TriggerSource, subscriptions: ReadonlyArray<TriggerSubscription>) =>
      (report: Stream.Success<ReturnType<TriggerSource["observe"]>>) =>
        decodeReport(report).pipe(
          Effect.matchEffect({
            onFailure: (error) =>
              Effect.logWarning("Condition state or Trigger event does not decode; skipping it", {
                source: source.id,
                item: keyOf(report.key),
                message: error.message,
              }),
            onSuccess: (decoded) => admit(source, subscriptions, decoded),
          }),
        );

    const failAndWait = (source: TriggerSource, error: SourceFailure) =>
      setHealth(source.id, "failed", error.message).pipe(
        Effect.andThen(() => waitForRetry(error, connectionsChanged)),
      );

    const observe = (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      fingerprint: string,
    ) =>
      source.observe(subscriptions, sweepReadPort, reportHealthOf(source)).pipe(
        Stream.runForEach(admitReport(source, subscriptions)),
        Effect.catchTag("SourceFailure", (error: SourceFailure) => failAndWait(source, error)),
        Effect.catchCause((cause) =>
          EffectCause.hasInterruptsOnly(cause)
            ? Effect.void
            : setHealth(source.id, "failed", EffectCause.pretty(cause)),
        ),
        Effect.ensuring(Ref.update(fingerprints, withoutFingerprint(source.id, fingerprint))),
      );

    const syncSource = Effect.fn("TriggerObservation.syncSource")(function* (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      allowlists: string,
    ) {
      const nextFingerprint = `${fingerprintOf(subscriptions)}:${allowlists}`;
      const currentFingerprint = (yield* Ref.get(fingerprints)).get(source.id);
      if (currentFingerprint === nextFingerprint) return;
      yield* Ref.update(fingerprints, (current) => new Map(current).set(source.id, nextFingerprint));
      if (subscriptions.length === 0) {
        yield* FiberMap.remove(fibers, source.id);
        yield* source.observe([]).pipe(Stream.runDrain, Effect.ignore);
        yield* setHealth(source.id, "idle", null);
        return;
      }
      yield* setHealth(source.id, "observing", null);
      yield* FiberMap.run(fibers, source.id, observe(source, subscriptions, nextFingerprint));
    });

    const syncSources = Effect.fn("TriggerObservation.syncSources")(function* () {
      const listed = yield* workflows.list;
      const [atMillis, registryState] = yield* Effect.all([Clock.currentTimeMillis, registry.state], {
        concurrency: 1,
      });
      const subscriptions = yield* store.activate(
        subscriptionsOf(
          listed.workflows,
          registryState.workspaces.map(({ config }) => config.id),
          conditionEntries,
        ),
        atMillis,
      );
      const allowlists = assigneeAllowlistsOf(registryState);
      yield* Effect.forEach(
        sources,
        (source) => syncSource(source, sourceSubscriptions(source, subscriptions), allowlists),
        { concurrency: 1, discard: true },
      );
    });

    const refresh = () =>
      refreshGate.withPermit(
        syncSources().pipe(
          Effect.catchCause((cause) => Effect.logError("trigger subscription refresh failed", { cause })),
        ),
      );

    const resetFailedSources = Effect.fn("TriggerObservation.resetFailedSources")(function* () {
      const failed = [...(yield* Ref.get(health)).values()].filter(({ status }) => status === "failed");
      const failedIds = new Set(failed.map(({ source }) => source));
      yield* Effect.forEach(failed, ({ source }) => FiberMap.remove(fibers, source), {
        concurrency: 1,
        discard: true,
      });
      yield* Ref.update(
        fingerprints,
        (current) => new Map([...current].filter(([source]) => !failedIds.has(source))),
      );
    });
    const resetWhenConnectionsChanged = (event: DaemonEvent) =>
      DaemonEvent.guards.ConnectionsChanged(event) ? resetFailedSources() : Effect.void;
    yield* refresh().pipe(Effect.repeat(Schedule.spaced("5 seconds")), Effect.forkScoped);
    yield* bus.events.pipe(
      Stream.filter(subscriptionsChanged),
      Stream.runForEach((event) => Effect.andThen(resetWhenConnectionsChanged(event), refresh)),
      Effect.forkScoped,
    );

    return { health, refresh };
  });
