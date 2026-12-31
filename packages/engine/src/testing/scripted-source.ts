import { WorkflowAvailability } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as PubSub from "effect/PubSub";
import * as Ref from "effect/Ref";
import * as Stream from "effect/Stream";
import type * as Take from "effect/Take";

import type {
  ConditionState,
  SourceFailure,
  TriggerEvent,
  TriggerSource,
  TriggerSourceId,
  TriggerSubscription,
} from "../triggers/trigger-source";

export interface ScriptedSource {
  readonly source: TriggerSource;
  readonly emit: (report: ConditionState | TriggerEvent) => Effect.Effect<void>;
  readonly fail: (failure: SourceFailure) => Effect.Effect<void>;
  readonly subscriptions: Effect.Effect<ReadonlyArray<TriggerSubscription>>;
}

export const scriptedSource = (id: TriggerSourceId, entries: TriggerSource["entries"]) =>
  Effect.gen(function* () {
    const signals = yield* PubSub.unbounded<Take.Take<ConditionState | TriggerEvent, SourceFailure>>();
    const subscriptions = yield* Ref.make<ReadonlyArray<TriggerSubscription>>([]);
    const source: TriggerSource = {
      id,
      entries,
      availability: () => Effect.succeed(WorkflowAvailability.cases.Available.make({})),
      observe: (next) =>
        (next.length === 0 ? Stream.empty : Stream.fromPubSubTake(signals)).pipe(
          Stream.onStart(Ref.set(subscriptions, next)),
        ),
    };
    return {
      source,
      emit: (report) => PubSub.publish(signals, [report]).pipe(Effect.asVoid),
      fail: (failure) => PubSub.publish(signals, Exit.fail(failure)).pipe(Effect.asVoid),
      subscriptions: Ref.get(subscriptions),
    } satisfies ScriptedSource;
  });
