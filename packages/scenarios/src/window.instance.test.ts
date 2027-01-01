import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { rejectionOf } from "./rejection-of.ts";
import { readMainProcess } from "./start-cogwork-probe.mjs";
import { applicationOf, type Cogwork, startCogwork } from "./start-cogwork.mjs";
import { readSettings, recordThemeUpdates, refusedStarts } from "./window-probe.mjs";

const defaultSettings = {
  width: 1440,
  height: 1000,
  isDark: false,
  hasReducedMotion: true,
  language: "en-US",
  timeZone: "UTC",
  platform: "MacIntel",
  isMacUserAgent: true,
};

const settingsOf = ({ window }: Cogwork) => Effect.promise(() => readSettings(window));

const mainProcessIsDark = (cogwork: Cogwork) =>
  Effect.promise(() => applicationOf(cogwork).evaluate(({ nativeTheme }) => nativeTheme.shouldUseDarkColors));

const checkLaunch = Effect.fn("checkLaunch")(function* (cogwork: Cogwork) {
  const { commandLine, environment } = yield* Effect.promise(() => readMainProcess(applicationOf(cogwork)));
  assert.deepStrictEqual([environment.LANG, environment.LC_ALL], ["en_US.UTF-8", "en_US.UTF-8"]);
  assert.include(commandLine, "-AppleShowScrollBars Always");
});

const checkResize = Effect.fn("checkResize")(function* (cogwork: Cogwork) {
  yield* Effect.promise(() => cogwork.resizeWindow({ width: 600, height: 1000 }));
  assert.deepStrictEqual(yield* settingsOf(cogwork), { ...defaultSettings, width: 600 });
  assert.propertyVal(
    yield* rejectionOf(() => cogwork.resizeWindow({ width: 600.5, height: 1000 })),
    "message",
    '`resizeWindow` takes { width, height } with two whole numbers above 0. It got {"width":600.5,"height":1000}.',
  );
});

const checkColorScheme = Effect.fn("checkColorScheme")(function* (cogwork: Cogwork) {
  const before = yield* settingsOf(cogwork);
  assert.isFalse(yield* mainProcessIsDark(cogwork));
  const themeUpdates = yield* Effect.promise(() => recordThemeUpdates(applicationOf(cogwork)));
  yield* Effect.promise(() => cogwork.setColorScheme("dark"));
  yield* Effect.promise(() => cogwork.setColorScheme("dark"));
  assert.deepStrictEqual(yield* settingsOf(cogwork), { ...before, isDark: true });
  assert.isTrue(yield* mainProcessIsDark(cogwork));
  assert.deepStrictEqual(yield* Effect.promise(themeUpdates), [true]);
});

describe("the window of an instance", () => {
  it.live("[AS-2322] has the same values on each machine, and changes its size and its colour scheme", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      assert.deepStrictEqual(yield* settingsOf(cogwork), defaultSettings);
      yield* checkLaunch(cogwork);
      yield* checkResize(cogwork);
      yield* checkColorScheme(cogwork);
    }),
  );

  it.live("[AS-2322] starts with `windowSize` and `colorScheme`, and the mode of the app wins", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork({
        windowSize: { width: 900, height: 700 },
        colorScheme: "dark",
      });
      assert.deepStrictEqual(yield* settingsOf(cogwork), {
        ...defaultSettings,
        width: 900,
        height: 700,
        isDark: true,
      });
      assert.isTrue(yield* mainProcessIsDark(cogwork));
      yield* Effect.promise(() =>
        applicationOf(cogwork).evaluate(({ nativeTheme }) => {
          nativeTheme.themeSource = "light";
        }),
      );
      assert.isFalse(yield* mainProcessIsDark(cogwork));
    }),
  );

  it.live.each(refusedStarts)(
    "[AS-2322] does not start with a wrong option: $message",
    ({ options, message }) =>
      Effect.gen(function* () {
        assert.propertyVal(yield* rejectionOf(() => startCogwork(options)), "message", message);
      }),
  );
});
