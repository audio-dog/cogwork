import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import type { WindowFocusOptions, WindowFocusVerbs } from "./abilities/window-focus.mjs";
import { acquireAbilityFolder } from "./acquire-ability-folder.ts";
import { acquireCogwork } from "./acquire-cogwork.ts";
import { rejectionOf } from "./rejection-of.ts";
import { applicationOf, type Cogwork, type CogworkOptions } from "./start-cogwork.mjs";
import {
  changeRealFocus,
  countRealCalls,
  readFirstFocus,
  readFocus,
  readVisibility,
  recordFocusEvents,
} from "./window-focus-probe.mjs";

const acquire = (options: CogworkOptions & WindowFocusOptions = {}) =>
  acquireCogwork<WindowFocusVerbs>(options);

const withFocus = {
  pageHasFocus: true,
  windowIsFocused: true,
  focusedWindow: "the window",
};

const withNoFocus = {
  pageHasFocus: false,
  windowIsFocused: false,
  focusedWindow: null,
};

const focusOf = (cogwork: Cogwork) => Effect.promise(() => readFocus(applicationOf(cogwork), cogwork.window));

const firstFocusOf = ({ window }: Cogwork) => Effect.promise(() => readFirstFocus(window));

const inEachPlace = (events: ReadonlyArray<readonly [string, boolean]>) => ({
  page: events,
  window: events,
  app: events,
});

describe("the focus of the window of an instance", () => {
  it.live(
    "[AS-2341] takes the focus from the window and gives it back, and the machine changes nothing",
    () =>
      Effect.gen(function* () {
        const cogwork = yield* acquire();
        const app = applicationOf(cogwork);
        const { blurWindow, focusWindow, window } = cogwork;
        assert.deepStrictEqual(yield* focusOf(cogwork), withFocus);
        const readEvents = yield* Effect.promise(() => recordFocusEvents(app, window));
        const readRealCalls = yield* Effect.promise(() => countRealCalls(app));

        yield* Effect.promise(blurWindow);
        assert.deepStrictEqual(yield* focusOf(cogwork), withNoFocus);
        assert.strictEqual(yield* Effect.promise(() => readVisibility(window)), "visible");
        assert.deepStrictEqual<object>(yield* Effect.promise(readEvents), inEachPlace([["blur", false]]));

        yield* Effect.promise(() => changeRealFocus(app, window));
        assert.deepStrictEqual(yield* focusOf(cogwork), withNoFocus);

        yield* Effect.promise(focusWindow);
        yield* Effect.promise(focusWindow);
        assert.deepStrictEqual(yield* focusOf(cogwork), withFocus);
        assert.deepStrictEqual<object>(
          yield* Effect.promise(readEvents),
          inEachPlace([
            ["blur", false],
            ["focus", true],
          ]),
        );
        assert.deepStrictEqual(yield* Effect.promise(readRealCalls), {
          focus: 0,
          blur: 0,
          show: 0,
          showInactive: 0,
          hide: 0,
        });
      }),
  );

  it.live("[AS-2341] starts each time with no focus, and keeps the state over a close and a reload", () =>
    Effect.gen(function* () {
      const abilityFolder = yield* acquireAbilityFolder(["first-focus.mjs"]);
      const cogwork = yield* acquire({ focused: false, abilityFolder });
      assert.isFalse(yield* firstFocusOf(cogwork));
      yield* Effect.promise(() => cogwork.closeWindow());
      yield* Effect.promise(() => cogwork.openWindow());
      assert.deepStrictEqual(yield* focusOf(cogwork), withNoFocus);

      yield* Effect.promise(() => cogwork.focusWindow());
      yield* Effect.promise(() => cogwork.window.reload());
      assert.deepStrictEqual(yield* focusOf(cogwork), withFocus);

      yield* Effect.promise(() => cogwork.restart());
      assert.isFalse(yield* firstFocusOf(cogwork));
      assert.deepStrictEqual(yield* focusOf(cogwork), withNoFocus);

      yield* Effect.promise(() => cogwork.quit());
      const notRunning = "The app of the instance does not run.";
      assert.propertyVal(yield* rejectionOf(() => cogwork.blurWindow()), "message", notRunning);
      assert.propertyVal(yield* rejectionOf(() => cogwork.focusWindow()), "message", notRunning);
    }),
  );
});
