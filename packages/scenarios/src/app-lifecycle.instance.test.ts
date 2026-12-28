import { assert, describe, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";

import { acquireCogwork } from "./acquire-cogwork.ts";
import { readDaemonId, refuseQuit, runProgramWithClock, turnCloseToHideOff } from "./app-lifecycle-probe.mjs";
import { readCloseToHide, writeText } from "./files-and-git-probe.mjs";
import { registerWorkspace } from "./registered-workspace.ts";
import { rejectionOf } from "./rejection-of.ts";
import { exists, processesLeft, processTree, readMainProcess, stillRunning } from "./start-cogwork-probe.mjs";
import { applicationOf, type Cogwork } from "./start-cogwork.mjs";
import { readSettings } from "./window-probe.mjs";

const minute = 60_000;
const hour = 60 * minute;

const timeOf = (iso: string) => DateTime.toEpochMillis(DateTime.makeUnsafe(iso));

const windowShows = (cogwork: Cogwork) => Effect.promise(() => cogwork.windowShows());

const daemonStatus = (cogwork: Cogwork) => Effect.promise(() => cogwork.send("GetStatus"));

const daemonStart = (cogwork: Cogwork) =>
  daemonStatus(cogwork).pipe(Effect.map(({ startedAtMillis }) => startedAtMillis));

const mainProcessId = (cogwork: Cogwork) =>
  Effect.promise(() => readMainProcess(applicationOf(cogwork))).pipe(Effect.map(({ pid }) => pid));

// The real time is not a proof of the clock: it can be later than the time of the instance.
const assertHourAfter = (time: number, quitTime: number) => {
  assert.isAtLeast(time, quitTime + hour);
  assert.isBelow(time, quitTime + hour + 5 * minute);
};

const checkSecondStart = Effect.fn("checkSecondStart")(function* (cogwork: Cogwork, quitTime: number) {
  const { window } = cogwork;
  const status = yield* daemonStatus(cogwork);
  assert.deepStrictEqual(
    status.workspaces.map(({ displayName }) => displayName),
    ["example"],
  );
  assertHourAfter(status.startedAtMillis, quitTime);
  assertHourAfter(yield* Effect.promise(() => window.evaluate<number>("Date.now()")), quitTime);
  assertHourAfter(timeOf(cogwork.now()), quitTime);
  const settings = yield* Effect.promise(() => readSettings(window));
  assert.include(settings, { width: 1440, height: 1000, platform: "MacIntel", hasReducedMotion: true });
  assert.isFalse(yield* Effect.promise(() => readCloseToHide(window)));
});

const checkHiddenWindow = Effect.fn("checkHiddenWindow")(function* (cogwork: Cogwork) {
  yield* Effect.promise(() => cogwork.closeWindow());
  assert.isFalse(yield* windowShows(cogwork));
  assert.strictEqual((yield* daemonStatus(cogwork)).health, "running");
  yield* Effect.promise(() => cogwork.openWindow());
  assert.isTrue(yield* windowShows(cogwork));
});

const checkCloseThatQuits = Effect.fn("checkCloseThatQuits")(function* (cogwork: Cogwork) {
  const appId = yield* mainProcessId(cogwork);
  const processes = yield* Effect.promise(() => processTree(appId));
  const daemonId = yield* Effect.promise(() => readDaemonId(cogwork.instanceFolder));
  assert.include(processes, daemonId);
  yield* Effect.promise(() => readCloseToHide(cogwork.window));
  yield* Effect.promise(() => turnCloseToHideOff(cogwork.window));

  yield* Effect.promise(() => cogwork.closeWindow());
  assert.deepStrictEqual(yield* Effect.promise(() => stillRunning([appId, daemonId])), []);
  assert.deepStrictEqual(yield* Effect.promise(() => processesLeft(processes)), []);
  assert.throws(() => cogwork.window, "The app of the instance does not run");
});

const checkDaemonStop = Effect.fn("checkDaemonStop")(function* (cogwork: Cogwork, signal?: "SIGKILL") {
  const before = yield* daemonStart(cogwork);
  yield* Effect.promise(() => cogwork.stopDaemon(signal));
  assert.isAbove(yield* daemonStart(cogwork), before);
  assert.isTrue(yield* windowShows(cogwork));
});

const notRunning = "The app of the instance does not run.";

const callsThatNeedTheApp = [
  { name: "send", call: ({ send }: Cogwork) => send("GetStatus"), message: notRunning },
  {
    name: "resizeWindow",
    call: ({ resizeWindow }: Cogwork) => resizeWindow({ width: 900, height: 700 }),
    message: "The app of the instance does not run, or it has no window yet.",
  },
  {
    name: "setColorScheme",
    call: ({ setColorScheme }: Cogwork) => setColorScheme("dark"),
    message: notRunning,
  },
  { name: "openWindow", call: ({ openWindow }: Cogwork) => openWindow(), message: notRunning },
  { name: "stopDaemon", call: ({ stopDaemon }: Cogwork) => stopDaemon(), message: notRunning },
];

const checkNoApp = Effect.fn("checkNoApp")(function* (cogwork: Cogwork) {
  assert.throws(() => cogwork.window, "The app of the instance does not run");
  for (const { name, call, message } of callsThatNeedTheApp) {
    assert.propertyVal(yield* rejectionOf<unknown>(() => call(cogwork)), "message", message, name);
  }
  assert.isFalse(yield* windowShows(cogwork));
});

const endings = [
  { verb: "quit", end: ({ quit }: Cogwork) => quit() },
  { verb: "closeWindow", end: ({ closeWindow }: Cogwork) => closeWindow() },
];

describe("the start and the end of the app of an instance", () => {
  it.live("[AS-2318] starts the app again on the same Data folder, after a change of a file and a move", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      yield* Effect.promise(() => registerWorkspace(cogwork));
      yield* Effect.promise(() => cogwork.quit());
      const quitTime = timeOf(cogwork.now());
      yield* Effect.promise(() =>
        writeText(`${cogwork.dataFolder}/desktop/window-preferences.json`, '{ "closeToHide": false }'),
      );
      yield* Effect.promise(() => cogwork.moveClock({ hours: 1 }));
      yield* Effect.promise(() => cogwork.start());
      yield* checkSecondStart(cogwork, quitTime);
    }),
  );

  it.live("[AS-2327] hides and shows the window, and ends the app when “Close to hide” is off", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      yield* checkHiddenWindow(cogwork);
      yield* checkCloseThatQuits(cogwork);
      yield* Effect.promise(() => cogwork.start());
      assert.isTrue(yield* windowShows(cogwork));
    }),
  );

  it.live("[AS-2319] stops the daemon, which the app starts again three times in one start", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      yield* checkDaemonStop(cogwork, "SIGKILL");
      yield* Effect.promise(() => runProgramWithClock(cogwork.instanceFolder));
      yield* checkDaemonStop(cogwork);
      yield* checkDaemonStop(cogwork);
      const lastStart = yield* daemonStart(cogwork);
      assert.propertyVal(
        yield* rejectionOf(() => cogwork.stopDaemon()),
        "message",
        "`stopDaemon` stops the daemon 3 times at most in one start of the app: the app starts it no more. Call `cogwork.restart()` first.",
      );
      assert.strictEqual(yield* daemonStart(cogwork), lastStart);
    }),
  );

  it.live("[AS-2318] refuses a second start, and each call that needs the app after `quit`", () =>
    Effect.gen(function* () {
      const cogwork = yield* acquireCogwork();
      assert.propertyVal(
        yield* rejectionOf(() => cogwork.start()),
        "message",
        "The app of the instance runs already.",
      );
      yield* Effect.promise(() => cogwork.quit());
      yield* checkNoApp(cogwork);
      const startAndQuit = () => Promise.all([cogwork.start(), cogwork.quit()]);
      yield* Effect.promise(startAndQuit);
      yield* checkNoApp(cogwork);
    }),
  );

  it.live.each(endings)("[AS-2318, AS-2327] leaves no folder when it ends after `$verb`", ({ end }) =>
    Effect.gen(function* () {
      const folder = yield* acquireCogwork().pipe(
        Effect.tap((cogwork) => Effect.promise(() => end(cogwork))),
        Effect.map(({ instanceFolder }) => instanceFolder),
        Effect.scoped,
      );
      assert.isFalse(yield* Effect.promise(() => exists(folder)));
    }),
  );

  it.live("[AS-2318] rejects when the app does not end, and stops its processes at the end", () =>
    Effect.gen(function* () {
      const processes = yield* Effect.gen(function* () {
        const cogwork = yield* acquireCogwork();
        const appId = yield* mainProcessId(cogwork);
        const running = yield* Effect.promise(() => processTree(appId));
        yield* Effect.promise(() => refuseQuit(applicationOf(cogwork)));
        assert.propertyVal(
          yield* rejectionOf(() => cogwork.quit()),
          "message",
          "The app and its daemon did not end within 30 seconds.",
        );
        return running;
      }).pipe(Effect.scoped);
      assert.deepStrictEqual(yield* Effect.promise(() => processesLeft(processes)), []);
    }),
  );
});
