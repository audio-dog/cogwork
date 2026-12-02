import { DaemonEvent, keyOf, type TriggerSourceHealth, type WorkflowCatalogKey } from "@cogwork/contracts";
import * as EffectCause from "effect/Cause";
import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import * as Ref from "effect/Ref";
import * as Schedule from "effect/Schedule";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Stream from "effect/Stream";

import { DaemonEventBus } from "./daemon-event-bus";
import { providerPollInterval } from "./provider-trigger-source";
import { WorkspaceRegistry } from "./registry-service";
import type * as TriggerAdmit from "./trigger-observation-admit";
import { TriggerObservationStore } from "./trigger-observation-store";
import { fingerprintOf, sourceSubscriptions, subscriptionsOf } from "./trigger-observation-subscriptions";
import { SweepReadPort } from "./trigger-observation-sweep";
import {
  type SourceFailure,
  TriggerEvent,
  type TriggerSource,
  type TriggerSubscription,
} from "./trigger-source";
import { Workflows } from "./workflow";

const decodeTriggerEvent = Schema.decodeUnknownEffect(TriggerEvent);

const waitForRetry = (failure: SourceFailure) => {
  const retryRules = [
    { matches: failure.reason === "connection-not-ready", wait: Effect.never },
    { matches: failure.retryAfterMillis === null, wait: Effect.sleep(providerPollInterval) },
  ];
  return retryRules.find(({ matches }) => matches)?.wait ?? Effect.sleep(failure.retryAfterMillis ?? 0);
};

type Admit = Effect.Success<ReturnType<typeof TriggerAdmit.make>>["admit"];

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

    const observe = (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
      fingerprint: string,
    ) =>
      source.observe(subscriptions, sweepReadPort, reportHealthOf(source)).pipe(
        Stream.runForEach((event) =>
          decodeTriggerEvent(event).pipe(
            Effect.matchEffect({
              onFailure: (error) =>
                Effect.logWarning("Trigger event does not decode; skipping it", {
                  source: source.id,
                  item: keyOf(event.key),
                  message: error.message,
                }),
              onSuccess: (decoded) => admit(source, subscriptions, decoded),
            }),
          ),
        ),
        Effect.catchTag("SourceFailure", (error: SourceFailure) =>
          setHealth(source.id, "failed", error.message).pipe(Effect.andThen(waitForRetry(error))),
        ),
        Effect.catchCause((cause) =>
          EffectCause.hasInterruptsOnly(cause)
            ? Effect.void
            : setHealth(source.id, "failed", EffectCause.pretty(cause)),
        ),
        Effect.ensuring(
          Ref.update(fingerprints, (current) => {
            if (current.get(source.id) !== fingerprint) return current;
            const next = new Map(current);
            next.delete(source.id);
            return next;
          }),
        ),
      );

    const syncSource = Effect.fn("TriggerObservation.syncSource")(function* (
      source: TriggerSource,
      subscriptions: ReadonlyArray<TriggerSubscription>,
    ) {
      const nextFingerprint = fingerprintOf(subscriptions);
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

    const refresh = () =>
      refreshGate.withPermit(
        workflows.list.pipe(
          Effect.flatMap((listed) =>
            Effect.all([Clock.currentTimeMillis, registry.state], { concurrency: 1 }).pipe(
              Effect.flatMap(([atMillis, registryState]) =>
                store.activate(
                  subscriptionsOf(
                    listed.workflows,
                    registryState.workspaces.map(({ config }) => config.id),
                    conditionEntries,
                  ),
                  atMillis,
                ),
              ),
              Effect.flatMap((subscriptions) =>
                Effect.forEach(
                  sources,
                  (source) => syncSource(source, sourceSubscriptions(source, subscriptions)),
                  { concurrency: 1, discard: true },
                ),
              ),
            ),
          ),
          Effect.catchCause((cause) => Effect.logError("trigger subscription refresh failed", { cause })),
        ),
      );

    const workflowChanged = (event: DaemonEvent) =>
      DaemonEvent.guards.WorkflowChanged(event) || DaemonEvent.guards.WorkflowDeleted(event);
    const subscriptionsChanged = (event: DaemonEvent) =>
      workflowChanged(event) || DaemonEvent.guards.ConnectionsChanged(event);
    function resetFailedSources() {
      return Ref.get(health).pipe(
        Effect.map((current) => [...current.values()].filter(({ status }) => status === "failed")),
        Effect.flatMap((failed) => {
          const failedIds = new Set(failed.map(({ source }) => source));
          return Effect.forEach(failed, ({ source }) => FiberMap.remove(fibers, source), {
            concurrency: 1,
            discard: true,
          }).pipe(
            Effect.andThen(
              Ref.update(
                fingerprints,
                (current) => new Map([...current].filter(([source]) => !failedIds.has(source))),
              ),
            ),
          );
        }),
      );
    }
    yield* Effect.forkScoped(
      Effect.all(
        [
          refresh().pipe(Effect.repeat(Schedule.spaced("5 seconds"))),
          bus.events.pipe(
            Stream.filter(subscriptionsChanged),
            Stream.runForEach((event) =>
              (DaemonEvent.guards.ConnectionsChanged(event) ? resetFailedSources() : Effect.void).pipe(
                Effect.andThen(refresh),
              ),
            ),
          ),
        ],
        { concurrency: "unbounded", discard: true },
      ),
    );

    return { health, refresh };
  });
