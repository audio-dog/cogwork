import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { menusThatLoseAnswer } from "./lost-answers-probe.mjs";
import { rejectionOf } from "./rejection-of.ts";

describe("a click on a menu item when the main process loses an answer", () => {
  it.live("[AS-2333] looks for the item again, and clicks it one time", () =>
    Effect.gen(function* () {
      const { clickSend, clicks } = yield* Effect.promise(() => menusThatLoseAnswer("look"));
      yield* Effect.promise(clickSend);
      assert.strictEqual(clicks(), 1);
    }),
  );

  it.live("[AS-2333] rejects and does not click again when the answer of the click is lost", () =>
    Effect.gen(function* () {
      const { clickSend, clicks } = yield* Effect.promise(() => menusThatLoseAnswer("click"));
      assert.include(
        String(yield* rejectionOf<unknown>(clickSend)),
        "Resulting promise was garbage collected",
      );
      assert.strictEqual(clicks(), 1);
    }),
  );
});
