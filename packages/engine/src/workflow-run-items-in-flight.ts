import { keyOf, type WorkItemKey, type WorkItemRef } from "@cogwork/contracts";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

const withoutOne = (items: ReadonlyArray<WorkItemKey>, item: WorkItemKey) =>
  items.filter((_, index) => index !== items.indexOf(item));

export const make = Effect.map(Ref.make<ReadonlyArray<WorkItemKey>>([]), (held) => ({
  holding: <A, E, R>(item: WorkItemRef, effect: Effect.Effect<A, E, R>) =>
    Effect.acquireUseRelease(
      Ref.update(held, (items) => [...items, keyOf(item)]),
      () => effect,
      () => Ref.update(held, (items) => withoutOne(items, keyOf(item))),
    ),
  itemsInFlight: Effect.map(Ref.get(held), (items): ReadonlySet<WorkItemKey> => new Set(items)),
}));
