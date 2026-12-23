import * as Clock from "effect/Clock";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Ref from "effect/Ref";
import * as Semaphore from "effect/Semaphore";

export type ReadFreshness = "shared" | "fresh";

const maxAgeMillis = 60_000;

interface KeptRead<A> {
  readonly startedAtMillis: number;
  readonly value: A;
}

interface KeyPermit {
  readonly permit: Semaphore.Semaphore;
  readonly holders: number;
}

type ByKey<A> = ReadonlyMap<string, A>;

const isRecentAt =
  (atMillis: number) =>
  ({ startedAtMillis }: KeptRead<unknown>) =>
    atMillis - startedAtMillis < maxAgeMillis;

const keep =
  <A>(key: string, read: KeptRead<A>) =>
  (reads: ByKey<KeptRead<A>>) => {
    const current = reads.get(key);
    if (current !== undefined && current.startedAtMillis > read.startedAtMillis) return reads;
    const isRecent = isRecentAt(read.startedAtMillis);
    return new Map([...reads].filter(([, other]) => isRecent(other))).set(key, read);
  };

const joinPermit = (key: string) => (permits: ByKey<KeyPermit>) => {
  const { permit, holders } = permits.get(key) ?? { permit: Semaphore.makeUnsafe(1), holders: 0 };
  return [permit, new Map(permits).set(key, { permit, holders: holders + 1 })] as const;
};

const leavePermit = (key: string) => (permits: ByKey<KeyPermit>) => {
  const held = permits.get(key);
  if (held !== undefined && held.holders > 1)
    return new Map(permits).set(key, { ...held, holders: held.holders - 1 });
  return new Map([...permits].filter(([other]) => other !== key));
};

export const make = Effect.fn("SharedRead.make")(function* <Target, A, E, R>(
  keyOf: (target: Target) => string,
  read: (target: Target) => Effect.Effect<A, E, R>,
) {
  const reads = yield* Ref.make<ByKey<KeptRead<A>>>(new Map());
  const permits = yield* Ref.make<ByKey<KeyPermit>>(new Map());

  const kept = (target: Target) =>
    Effect.zipWith(Clock.currentTimeMillis, Ref.get(reads), (now, current) =>
      Option.fromUndefinedOr(current.get(keyOf(target))).pipe(
        Option.filter(isRecentAt(now)),
        Option.map(({ value }) => value),
      ),
    );

  const fresh = Effect.fn("SharedRead.fresh")(function* (target: Target) {
    const startedAtMillis = yield* Clock.currentTimeMillis;
    const value = yield* read(target);
    yield* Ref.update(reads, keep(keyOf(target), { startedAtMillis, value }));
    return value;
  });

  const keptOrElse = <E2, R2>(target: Target, otherwise: Effect.Effect<A, E2, R2>) =>
    Effect.flatMap(kept(target), Option.match({ onNone: () => otherwise, onSome: Effect.succeed }));

  // A reader that waited for a failed read reads again and does not take the failure: the request
  // budget can stop the Caller class of one reader and permit the other.
  const oneAtATime = (target: Target) =>
    Effect.acquireUseRelease(
      Ref.modify(permits, joinPermit(keyOf(target))),
      (permit) => permit.withPermit(keptOrElse(target, fresh(target))),
      () => Ref.update(permits, leavePermit(keyOf(target))),
    );

  const shared = (target: Target) => keptOrElse(target, oneAtATime(target));

  return { kept, shared, fresh };
});
