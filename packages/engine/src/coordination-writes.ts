import { keyOf, type WorkItemKey, type WorkItemRef } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as PubSub from "effect/PubSub";
import type * as Scope from "effect/Scope";

import type { CoordinationService, StackedOnClosedOutcome } from "./coordination";

export interface CoordinationWritesService {
  readonly publish: (ref: WorkItemRef) => Effect.Effect<void>;
  readonly subscribe: Effect.Effect<PubSub.Subscription<WorkItemKey>, never, Scope.Scope>;
}

const unwatchedWrites: CoordinationWritesService = {
  publish: () => Effect.void,
  subscribe: Effect.flatMap(PubSub.unbounded<WorkItemKey>(), PubSub.subscribe),
};

export const CoordinationWrites = Context.Reference<CoordinationWritesService>(
  "@cogwork/engine/coordination-writes/CoordinationWrites",
  { defaultValue: () => unwatchedWrites },
);

export const layer = Layer.effect(
  CoordinationWrites,
  Effect.map(PubSub.unbounded<WorkItemKey>(), (writes) => ({
    publish: (ref: WorkItemRef) => PubSub.publish(writes, keyOf(ref)).pipe(Effect.asVoid),
    subscribe: PubSub.subscribe(writes),
  })),
);

export const withWriteSignals = Effect.fn("CoordinationWrites.withWriteSignals")(function* <E, R>(
  makeCoordination: Effect.Effect<CoordinationService, E, R>,
) {
  const coordination = yield* makeCoordination;
  const writes = yield* CoordinationWrites;
  const signalled =
    (ref: WorkItemRef) =>
    <A, E2>(write: Effect.Effect<A, E2>) =>
      write.pipe(Effect.tap(() => writes.publish(ref)));
  const signalledOnChange =
    (ref: WorkItemRef) =>
    <E2>(write: Effect.Effect<StackedOnClosedOutcome, E2>) =>
      write.pipe(Effect.tap((outcome) => (outcome === "changed" ? writes.publish(ref) : Effect.void)));
  return {
    ...coordination,
    claim: (ref, input) => coordination.claim(ref, input).pipe(signalled(ref)),
    release: (ref, claim) => coordination.release(ref, claim).pipe(signalled(ref)),
    recordAttempt: (ref, input) => coordination.recordAttempt(ref, input).pipe(signalled(ref)),
    park: (ref, reason, operation) => coordination.park(ref, reason, operation).pipe(signalled(ref)),
    handBack: (ref, input) => coordination.handBack(ref, input).pipe(signalled(ref)),
    recordStackedOnClosed: (ref, pullRequest) =>
      coordination.recordStackedOnClosed(ref, pullRequest).pipe(signalledOnChange(ref)),
    clearStackedOnClosed: (ref, pullRequest) =>
      coordination.clearStackedOnClosed(ref, pullRequest).pipe(signalledOnChange(ref)),
  } satisfies CoordinationService;
});
