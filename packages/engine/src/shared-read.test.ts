import { assert, describe, it } from "@effect/vitest";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Ref from "effect/Ref";
import * as Result from "effect/Result";
import * as TestClock from "effect/testing/TestClock";

import * as SharedRead from "./shared-read";

const listWithHeldFirstRead = Effect.fn("SharedReadTest.listWithHeldFirstRead")(function* () {
  const started = yield* Ref.make(0);
  const firstEnds = yield* Deferred.make<void, "refused">();
  const list = yield* SharedRead.make(
    (key: string) => key,
    () =>
      Ref.updateAndGet(started, (count) => count + 1).pipe(
        Effect.tap((read) => (read === 1 ? Deferred.await(firstEnds) : Effect.void)),
      ),
  );
  return { list, started, firstEnds };
});

const start = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.forkChild(effect, { startImmediately: true });

describe("shared read", () => {
  it.effect("gives a reader that arrives during a read the result of that read", () =>
    Effect.gen(function* () {
      const { list, firstEnds } = yield* listWithHeldFirstRead();
      const first = yield* start(list.shared("a"));
      const second = yield* start(list.shared("a"));
      yield* Deferred.succeed(firstEnds, undefined);

      assert.deepStrictEqual([yield* Fiber.join(first), yield* Fiber.join(second)], [1, 1]);
    }),
  );

  it.effect("sends the reads of two keys one at a time", () =>
    Effect.gen(function* () {
      const { list, started, firstEnds } = yield* listWithHeldFirstRead();
      const first = yield* start(list.shared("a"));
      const second = yield* start(list.shared("b"));
      const startedDuringFirst = yield* Ref.get(started);
      yield* Deferred.succeed(firstEnds, undefined);

      assert.deepStrictEqual(
        [startedDuringFirst, yield* Fiber.join(first), yield* Fiber.join(second)],
        [1, 1, 2],
      );
    }),
  );

  it.effect("counts the age of a read from its start", () =>
    Effect.gen(function* () {
      const { list, firstEnds } = yield* listWithHeldFirstRead();
      const first = yield* start(list.shared("a"));
      yield* TestClock.adjust("40 seconds");
      yield* Deferred.succeed(firstEnds, undefined);
      yield* Fiber.join(first);
      yield* TestClock.adjust("19999 millis");
      const beforeLimit = yield* list.shared("a");
      yield* TestClock.adjust("1 millis");

      assert.deepStrictEqual([beforeLimit, yield* list.shared("a")], [1, 2]);
    }),
  );

  it.effect("keeps the newer of two reads when the older read ends last", () =>
    Effect.gen(function* () {
      const { list, firstEnds } = yield* listWithHeldFirstRead();
      const older = yield* start(list.fresh("a"));
      yield* TestClock.adjust("1 second");
      yield* list.fresh("a");
      yield* Deferred.succeed(firstEnds, undefined);
      yield* Fiber.join(older);

      assert.strictEqual(yield* list.shared("a"), 2);
    }),
  );

  it.effect("does not give a failed read to the reader that waited for it", () =>
    Effect.gen(function* () {
      const { list, firstEnds } = yield* listWithHeldFirstRead();
      const first = yield* start(Effect.result(list.shared("a")));
      const second = yield* start(Effect.result(list.shared("a")));
      yield* Deferred.fail(firstEnds, "refused");

      assert.deepStrictEqual(
        [yield* Fiber.join(first), yield* Fiber.join(second)],
        [Result.fail("refused"), Result.succeed(2)],
      );
    }),
  );
});
