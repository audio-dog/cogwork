import { assert } from "@effect/vitest";
import * as Effect from "effect/Effect";
import type * as Schema from "effect/Schema";

export const assertRejected = Effect.fn("assertRejected")(function* <A, R>(
  decoded: Effect.Effect<A, Schema.SchemaError, R>,
  expected: string,
) {
  const error = yield* Effect.flip(decoded);
  assert.strictEqual(error._tag, "SchemaError");
  assert.include(error.message, expected);
});
