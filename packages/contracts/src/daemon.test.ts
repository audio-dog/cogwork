import { assert, describe, it } from "@effect/vitest";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";

import { ControlStoreFailure } from "./daemon";

const FailureInput = Data.taggedEnum<typeof ControlStoreFailure.Encoded>();

describe("ControlStoreFailure", () => {
  it.effect("keeps legacy wire failures retryable", () =>
    Effect.gen(function* () {
      const failure = yield* Schema.decodeEffect(ControlStoreFailure)(
        FailureInput.ControlStoreFailure({ operation: "read Control store", message: "unavailable" }),
      );

      assert.isTrue(failure.retryable);
    }),
  );
});
