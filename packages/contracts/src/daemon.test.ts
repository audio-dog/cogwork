import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ControlStoreFailure } from "./daemon";

describe("ControlStoreFailure", () => {
  it.effect("keeps legacy wire failures retryable", () =>
    Effect.gen(function* () {
      const failure = yield* Schema.decodeEffect(ControlStoreFailure)({
        _tag: "ControlStoreFailure",
        operation: "read Control store",
        message: "unavailable",
      });

      assert.isTrue(failure.retryable);
    }),
  );
});
