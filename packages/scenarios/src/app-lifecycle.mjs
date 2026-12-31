import { existsSync, readFileSync, rmSync } from "node:fs";
import path from "node:path";

import { _electron } from "@playwright/test";
import { Effect } from "effect";

import { daemonIdFileOf } from "./clock.mjs";
import { sendCommand } from "./daemon-client.ts";
import { isRunning } from "./is-running.mjs";
import { readAgainWhenLost } from "./read-again.mjs";
import { waitUntil } from "./wait-until.mjs";

const preloads = ["electron-hold.cjs", "system-calls-preload.mjs"].map((name) =>
  path.join(import.meta.dirname, name),
);

const startDeadline = "10 seconds";
const endDeadline = "30 seconds";
const windowDeadline = "30 seconds";

// `maxRestarts` of `engine-supervisor.ts` in the desktop app.
const daemonRestarts = 3;

const absences = {
  app: "The app of the instance does not run.",
  window: "The app of the instance does not run, or it has no window yet.",
};

// `process.kill` takes 0 and a negative number for a group of processes.
const isProcessId = (id) => Number.isSafeInteger(id) && id > 1;

// Playwright sends the text of the next three functions to the main process, so they can use nothing outside them.
const closeByButton = ({ app, BrowserWindow }) => {
  globalThis.cogworkQuits = false;
  app.once("before-quit", () => {
    globalThis.cogworkQuits = true;
  });
  BrowserWindow.getAllWindows()[0].close();
};

const clickAppIcon = ({ app }) => {
  app.emit("activate");
};

const readWindowShows = ({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible() ?? false;

/**
 * @param {object} parts
 * @param {import("./instance.mjs").Instance} parts.instance
 * @param {(app: import("@playwright/test").ElectronApplication) => Promise<void>} parts.onStart
 *   Runs in each start, before the code of the app gets the event `ready`.
 * @param {(window: import("@playwright/test").Page) => Promise<void>} parts.onWindow The one place that prepares a
 *   window. It runs for each new window, before the first script of the page of the app.
 */
export const makeAppLifecycle = ({ instance, onStart, onWindow }) => {
  const daemonIdFile = daemonIdFileOf(instance.folder);
  const state = { run: undefined, isStuck: false };
  const windowErrors = [];

  const present = (part) => {
    const found = state.run?.[part];
    if (found === undefined) throw new Error(absences[part]);
    return found;
  };

  const daemonId = () => {
    const id = existsSync(daemonIdFile) ? Number(readFileSync(daemonIdFile, "utf8")) : undefined;
    return isProcessId(id) ? id : undefined;
  };

  const runningDaemon = () => {
    const id = daemonId();
    return isRunning(id) ? id : undefined;
  };

  const daemonAnswer = () => sendCommand(instance.dataFolder, "GetStatus");

  const prepareWindow = async (run, window) => {
    run.window ??= window;
    await onWindow(window);
    const browserWindow = await run.app.browserWindow(window);
    await browserWindow.evaluate((opened) => globalThis.cogworkHold.releaseWindow(opened));
  };

  const load = async (run) => {
    run.launched = _electron.launch({
      ...instance.launch,
      args: [...preloads.flatMap((file) => ["-r", file]), ...instance.launch.args],
    });
    const app = await run.launched;
    Object.assign(run, { app, process: app.process() });
    app.on("close", () => {
      state.run = undefined;
    });
    const openings = [];
    app.on("window", (window) => {
      const opening = prepareWindow(run, window);
      // The `stop` of `startCogwork` reports the error of a window that opens after the start.
      opening.catch((error) => {
        if (!run.isClosing) windowErrors.push(error);
      });
      openings.push(opening);
    });
    await onStart(app);
    await app.evaluate(() => globalThis.cogworkHold.releaseReady());
    const window = await app.firstWindow();
    await Promise.all(openings);
    await window.waitForURL((url) => url.href !== "about:blank");
    const browserWindow = await app.browserWindow(window);
    await waitUntil(
      () =>
        readAgainWhenLost(() =>
          browserWindow.evaluate((opened) => globalThis.cogworkHold.windowShown(opened)),
        ),
      windowDeadline,
      "The window did not show",
    );
  };

  const start = async () => {
    if (state.run !== undefined) throw new Error("The app of the instance runs already.");
    const run = { stops: 0 };
    state.run = run;
    state.isStuck = false;
    run.loaded = load(run);
    try {
      await run.loaded;
    } catch (error) {
      if (run.app === undefined) state.run = undefined;
      throw error;
    }
  };

  const startEnded = ({ loaded }) =>
    Effect.tryPromise(() => loaded).pipe(
      Effect.andThen(daemonAnswer()),
      Effect.timeout(startDeadline),
      Effect.ignore,
      Effect.runPromise,
    );

  const processesEnded = async () => {
    try {
      await waitUntil(
        () => state.run === undefined && runningDaemon() === undefined,
        endDeadline,
        "The app and its daemon did not end",
      );
    } catch (error) {
      state.isStuck = true;
      throw error;
    }
    // The system can give the ID to a different process later.
    rmSync(daemonIdFile, { force: true });
  };

  const closeWhenLaunched = async (run) => {
    run.isClosing = true;
    const app = await run.launched.catch(() => undefined);
    await app?.close();
  };

  // A second `close` of Playwright ends at once, also when the app still runs.
  const closeApp = () => Promise.all([state.run && closeWhenLaunched(state.run), processesEnded()]);

  const quit = async () => {
    if (state.run === undefined) return;
    await startEnded(state.run);
    await closeApp();
  };

  const killProcesses = async () => {
    // The app starts a daemon that ends again, so the app ends first.
    state.run?.process?.kill("SIGKILL");
    await waitUntil(() => state.run === undefined, endDeadline, "The app did not end after SIGKILL");
    const id = runningDaemon();
    if (id !== undefined) process.kill(id, "SIGKILL");
    await processesEnded();
  };

  const windowShows = async () => {
    const app = state.run?.app;
    if (app === undefined) return false;
    // The app can end during the call.
    return readAgainWhenLost(() => app.evaluate(readWindowShows)).catch(() => false);
  };

  const closeWindow = async () => {
    const app = present("app");
    await startEnded(state.run);
    if (!(await windowShows())) return;
    await app.evaluate(closeByButton);
    await waitUntil(async () => !(await windowShows()), windowDeadline, "The window did not close");
    const quits = await readAgainWhenLost(() => app.evaluate(() => globalThis.cogworkQuits)).catch(
      () => true,
    );
    if (quits) await processesEnded();
  };

  const openWindow = async () => {
    const app = present("app");
    if (await windowShows()) return;
    await app.evaluate(clickAppIcon);
    await waitUntil(windowShows, windowDeadline, "The window did not show");
  };

  const stopDaemon = async (signal = "SIGTERM") => {
    present("app");
    const { run } = state;
    if (run.stops >= daemonRestarts)
      throw new Error(
        `\`stopDaemon\` stops the daemon ${daemonRestarts} times at most in one start of the app: the app starts it no more. Call \`cogwork.restart()\` first.`,
      );
    run.stops += 1;
    await Effect.runPromise(daemonAnswer());
    const id = daemonId();
    process.kill(id, signal);
    await waitUntil(() => !isRunning(id), endDeadline, `The daemon did not end after ${signal}`);
    await Effect.runPromise(daemonAnswer());
  };

  return {
    present,
    windowErrors,
    end: async () => {
      if (state.isStuck) return killProcesses();
      try {
        await closeApp();
      } catch (error) {
        await killProcesses();
        throw error;
      }
    },
    verbs: {
      quit,
      start,
      restart: async () => {
        await quit();
        await start();
      },
      closeWindow,
      openWindow,
      windowShows,
      stopDaemon,
    },
  };
};
