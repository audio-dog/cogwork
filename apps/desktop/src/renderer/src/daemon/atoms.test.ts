import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { boundPullChunks, pullChunkSize } from "./atoms";

const chunksOf = <A>(stream: Stream.Stream<A>) =>
  stream.pipe(boundPullChunks, Stream.chunks, Stream.runCollect);

describe("boundPullChunks", () => {
  it.effect("splits a replay chunk before the pull atom retains it", () =>
    Effect.gen(function* () {
      const values = Array.from({ length: pullChunkSize * 3 + 1 }, (_, index) => index);

      const chunks = yield* chunksOf(Stream.fromIterable(values));

      assert.deepStrictEqual(
        chunks.map((chunk) => chunk.length),
        [pullChunkSize, pullChunkSize, pullChunkSize, 1],
      );
      assert.deepStrictEqual(chunks.flat(), values);
    }),
  );

  it.effect("does not delay small live chunks", () =>
    Effect.gen(function* () {
      const chunks = yield* chunksOf(Stream.concat(Stream.make(1), Stream.make(2)));

      assert.deepStrictEqual(chunks, [[1], [2]]);
    }),
  );
});
