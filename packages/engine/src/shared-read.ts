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

type KeptReads<A> = ReadonlyMap<string, KeptRead<A>>;

const isRecentAt =
  (atMillis: number) =>
  ({ startedAtMillis }: KeptRead<unknown>) =>
    atMillis - startedAtMillis < maxAgeMillis;

const keep =
  <A>(key: string, read: KeptRead<A>) =>
  (reads: KeptReads<A>) => {
    const hasNewerRead = (reads.get(key)?.startedAtMillis ?? 0) > read.startedAtMillis;
    if (hasNewerRead) return reads;
    const isRecent = isRecentAt(read.startedAtMillis);
    return new Map([...reads].filter(([, other]) => isRecent(other))).set(key, read);
  };

export const make = Effect.fn("SharedRead.make")(function* <Target, A, E, R>(
  keyOf: (target: Target) => string,
  read: (target: Target) => Effect.Effect<A, E, R>,
) {
  const reads = yield* Ref.make<KeptReads<A>>(new Map());
  const permit = yield* Semaphore.make(1);

  const kept = (target: Target) =>
    Effect.zipWith(Clock.currentTimeMillis, Ref.get(reads), (now, current) =>
      Option.fromUndefinedOr(current.get(keyOf(target))).pipe(
        Option.filter(isRecentAt(now)),
        Option.map(({ value }) => value),
      ),
    );

  const fresh = (target: Target) =>
    Effect.flatMap(Clock.currentTimeMillis, (startedAtMillis) =>
      Effect.tap(read(target), (value) => Ref.update(reads, keep(keyOf(target), { startedAtMillis, value }))),
    );

  const keptOrElse = <E2, R2>(target: Target, otherwise: Effect.Effect<A, E2, R2>) =>
    Effect.flatMap(kept(target), Option.match({ onNone: () => otherwise, onSome: Effect.succeed }));

  // A reader that waited for a failed read reads again and does not take the failure: the request
  // budget can stop the Caller class of one reader and permit the other.
  const shared = (target: Target) => keptOrElse(target, permit.withPermit(keptOrElse(target, fresh(target))));

  return { kept, shared, fresh };
});
