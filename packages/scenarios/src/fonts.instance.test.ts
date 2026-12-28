import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { FontsOptions } from "./abilities/fonts.mjs";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { readComputedFamily, readFixedWidths, readFonts } from "./fonts-probe.mjs";
import type { Cogwork, CogworkOptions } from "./start-cogwork.mjs";

const acquire = (options: CogworkOptions & FontsOptions) => acquireCogwork(options);

const entryOf = (family: string) => ({
  family,
  fullName: family,
  postscriptName: family,
  style: "Regular",
});

const checkFonts = Effect.fn("checkFonts")(function* ({ window }: Cogwork) {
  assert.deepStrictEqual(yield* Effect.promise(() => readFonts(window)), {
    permission: "granted",
    fonts: [entryOf("Cogwork Wide"), entryOf("Cogwork Fixed")],
  });
  // The font behind each name has the opposite form, so a name with no font fails the check.
  assert.deepStrictEqual(
    yield* Effect.promise(() => readFixedWidths(window, '"Cogwork Fixed", sans-serif')),
    [true, true, true, true],
  );
  assert.deepStrictEqual(yield* Effect.promise(() => readFixedWidths(window, '"Cogwork Wide", monospace')), [
    false,
    false,
    false,
    false,
  ]);
});

describe("the fonts of an instance", () => {
  it.live("[AS-2345] are the fonts of the option, also after a reload and a restart", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquire({
        fonts: [{ family: "Cogwork Wide" }, { family: "Cogwork Fixed", monospace: true }],
      });
      yield* checkFonts(cogwork);
      assert.strictEqual(
        yield* Effect.promise(() => readComputedFamily(cogwork.window, "Cogwork Wide")),
        '"Cogwork Wide"',
      );
      yield* Effect.promise(() => cogwork.window.reload());
      yield* checkFonts(cogwork);
      yield* Effect.promise(() => cogwork.restart());
      yield* checkFonts(cogwork);
    }),
  );

  it.live("[AS-2345] are none with no option", () =>
    Effect.gen(function* () {
      const { window } = yield* acquire({});
      assert.deepStrictEqual(yield* Effect.promise(() => readFonts(window)), {
        permission: "granted",
        fonts: [],
      });
    }),
  );
});
