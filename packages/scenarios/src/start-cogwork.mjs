import { writeFile } from "node:fs/promises";
import path from "node:path";

import { _electron } from "@playwright/test";
import { Effect } from "effect";

import { loadAbilities } from "./ability.mjs";
import { sendCommand } from "./daemon-client.ts";
import { gitOf } from "./instance-git.mjs";
import { prepareInstance } from "./instance.mjs";
import { fakeHarness } from "./live-harness.mjs";

/**
 * The verbs of an ability are in the typedef of its file in `abilities/`, except `now`, `moveClock`,
 * `resizeWindow` and `setColorScheme`, which each test gets.
 *
 * @typedef {object} Cogwork
 * @property {import("@playwright/test").Page} window The window of a desktop app that started on a
 *   new Data folder.
 * @property {string} dataFolder The Data folder of the instance. Write a file below it with Node while the app
 *   runs, as a person does with an editor. Do not open a database of the app.
 * @property {string} homeFolder The absolute path of the home folder of the instance. In a live run it has links to
 *   the sign-in of the person (`signIn` in `live-harness.mjs`): do not write, change or delete at or below one.
 * @property {string} instanceFolder The absolute path of the instance folder. A Scenario makes its own folders only
 *   below `scenario/` in it: each other name there belongs to the fixture. To read if a process of the instance
 *   runs, type a command that writes its process ID into a file there: `echo $$ > <file>` for the shell of a
 *   terminal, and `<command> & echo $! > <file>` for a program. Read the file with Node and call
 *   `process.kill(id, 0)`: it throws when no process has the ID.
 * @property {(folder: string, ...args: ReadonlyArray<string>) => Promise<string>} git Runs Git in a folder, an
 *   absolute path that exists, and gives its standard output with no space at the ends. Git has the home folder
 *   of the instance, so a push goes to the fake remote and Git reads no settings of the person. It reaches only a remote
 *   that is a folder. When Git fails,
 *   it rejects with an error that has the arguments, the code and the error output. It works also while the app
 *   does not run, and in a live run.
 * @property {import("./fake-github.mjs").FakeGitHub} github
 * @property {(turn: { result: object | null, rerun?: { repository: string, run: number } }) => Promise<void>} scriptTurn
 *   The turn runs the failed jobs of the CI run `rerun` again. In a live run, the real model does the
 *   work and gives the result, and this does nothing.
 * @property {import("./daemon-client.ts").Send} send Sends an RPC of the daemon by its name, as a second client
 *   does, and gives the decoded answer. The input is the encoded payload. A failure rejects with an error whose
 *   `cause` is the failure of the RPC. While the daemon starts, it waits 10 seconds at most. For an RPC that gives
 *   a stream, use `daemonClient` of `daemon-client.ts`.
 * @property {() => string} now The time of the instance as an ISO text.
 * @property {(amounts: { days?: number, hours?: number, minutes?: number, seconds?: number }) => Promise<string>} moveClock
 *   Moves the daemon, the window and the fakes forward together, and gives the new time as an ISO text. Each
 *   timer that is then due ends one time. While the app does not run, the next start has the new time. It
 *   rejects for a sum of 0, for a negative number, and in a live run.
 * @property {(size: import("./abilities/window-settings.mjs").WindowSize) => Promise<void>} resizeWindow Gives the
 *   page in the window this size in CSS pixels, and ends when the page has it. A later window of the instance has
 *   the size too. It rejects while the app does not run.
 * @property {(colorScheme: import("./abilities/window-settings.mjs").ColorScheme) => Promise<void>} setColorScheme
 *   Changes the colour scheme of the system, for the window and for `nativeTheme` of the main process, and ends
 *   when the two have it. A mode that the app set in `nativeTheme.themeSource` stays. The scheme that the instance
 *   has already changes nothing. It rejects while the app does not run.
 * @property {{ name: string, label: string }} harness The Harness that the Scenario drives: its name in
 *   the app, and its label in the window.
 * @property {number} turnTimeout The time in milliseconds that a step can wait for a turn of the Harness.
 */

/**
 * @typedef {object} CogworkOptions
 * @property {import("./live-harness.mjs").LiveHarness} [live]
 * @property {string} [startTime] The time of the instance at its start: an ISO time in UTC with `Z`, for
 *   example "2026-12-14T09:51:00Z". With no option it is "2026-12-16T10:00:00Z". A live run has the real time.
 * @property {import("./abilities/window-settings.mjs").WindowSize} [windowSize] The size of the page in the window
 *   before the first step, in CSS pixels: two whole numbers above 0. With no option it is 1440 by 1000.
 * @property {import("./abilities/window-settings.mjs").ColorScheme} [colorScheme] The colour scheme of the system
 *   before the first step. With no option it is "light", and never the scheme of the machine.
 * @property {Record<string, string>} [dataFiles] The files that the fixture writes into the Data folder one time,
 *   before the first start of the app: `{ "desktop/window-preferences.json": "{}" }`. A key is a path below the
 *   Data folder with `/` between its parts and no `..`. A value is the text of the file, also a text that does
 *   not parse.
 * @property {Record<string, string>} [homeFiles] The same for the home folder of the instance:
 *   `{ ".claude/settings.json": "{}" }`. It cannot have `.gitconfig`, which the fixture writes, or a path of the
 *   sign-in in a live run.
 * @property {string} [abilityFolder] The absolute path of one more folder of abilities. Only a test of
 *   the module gives it.
 */

/**
 * @template [Verbs=unknown]
 * @typedef {object} StartedCogwork
 * @property {Cogwork & Verbs} cogwork
 * @property {import("./instance.mjs").Instance} instance
 * @property {(options?: { beforeRemove?: () => unknown }) => Promise<void>} stop `beforeRemove` runs
 *   between the end of the app and the removal of the instance folder.
 */

const electronHold = path.join(import.meta.dirname, "electron-hold.cjs");

// The time of the pictures of the prototypes (UP-14), so that a picture of a built screen compares with them.
const defaultStartTime = "2026-12-16T10:00:00Z";

// `cogwork.mjs` adds these to `cogwork` after the start.
const fixtureParts = ["capture", "step"];

const absences = {
  app: "The app of the instance does not run.",
  window: "The app of the instance does not run, or it has no window yet.",
};

const contexts = new WeakMap();

const settingsOf = (live) =>
  live === undefined
    ? { harness: fakeHarness, turnTimeout: 60_000 }
    : { harness: { name: live.name, label: live.label }, turnTimeout: 600_000 };

const addVerbs = (cogwork, verbs) => {
  const taken = Object.keys(verbs).find(
    (name) => fixtureParts.includes(name) || Object.hasOwn(cogwork, name),
  );
  if (taken !== undefined) throw new Error(`\`cogwork\` has the verb \`${taken}\` already.`);
  Object.assign(cogwork, verbs);
};

const runEach = async (steps) => {
  const errors = [];
  for (const step of steps) {
    try {
      await step();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length > 0) throw errors[0];
};

/**
 * The app of the present start. A test of the module reads the main process with its `evaluate`.
 *
 * @param {Cogwork} cogwork
 * @returns {import("@playwright/test").ElectronApplication}
 */
export const applicationOf = (cogwork) => contexts.get(cogwork).app;

/**
 * @template [Verbs=unknown]
 * @param {CogworkOptions} [given]
 * @returns {Promise<StartedCogwork<Verbs>>}
 */
export const startCogwork = async (given = {}) => {
  const options = { ...given, startTime: given.startTime ?? defaultStartTime };
  const { live } = options;
  // A new ability takes effect when its file is in the folder, with no change to a different file. So
  // name no ability here.
  const abilities = await loadAbilities(options.abilityFolder);
  const instance = await prepareInstance(live, options);
  const running = { app: undefined, window: undefined };
  const windowErrors = [];

  const present = (part) => {
    if (running[part] === undefined) throw new Error(absences[part]);
    return running[part];
  };
  const cogwork = {
    get window() {
      return context.window;
    },
    dataFolder: instance.dataFolder,
    homeFolder: instance.home,
    instanceFolder: instance.folder,
    git: gitOf(instance.home),
    github: instance.github,
    scriptTurn: (turn) => writeFile(instance.turn, JSON.stringify(turn)),
    send: async (command, input) => {
      present("app");
      return Effect.runPromise(sendCommand(instance.dataFolder, command, input));
    },
    ...settingsOf(live),
  };
  const context = {
    instance,
    options,
    live,
    cogwork,
    get app() {
      return present("app");
    },
    get window() {
      return present("window");
    },
  };
  contexts.set(cogwork, context);

  const runParts = async (run) => {
    for (const ability of abilities) await run(ability);
  };

  const openWindow = async (app, window) => {
    running.window ??= window;
    await runParts((ability) => ability.onWindow?.(window, context));
    const browserWindow = await app.browserWindow(window);
    await browserWindow.evaluate((opened) => globalThis.cogworkHold.releaseWindow(opened));
  };

  const startApp = async () => {
    const app = await _electron.launch({
      ...instance.launch,
      args: ["-r", electronHold, ...instance.launch.args],
    });
    running.app = app;
    app.on("close", () => Object.assign(running, { app: undefined, window: undefined }));
    const openings = [];
    app.on("window", (window) => {
      const opening = openWindow(app, window);
      // `stop` reports the error of a window that opens after the start.
      opening.catch((error) => windowErrors.push(error));
      openings.push(opening);
    });
    await runParts((ability) => ability.onStart?.(app, context));
    await app.evaluate(() => globalThis.cogworkHold.releaseReady());
    const window = await app.firstWindow();
    await Promise.all(openings);
    await window.waitForURL((url) => url.href !== "about:blank");
  };

  const state = { stopped: false };
  const stop = async ({ beforeRemove } = {}) => {
    if (state.stopped) return;
    state.stopped = true;
    await runEach([
      ...windowErrors.map((error) => () => Promise.reject(error)),
      ...abilities.map((ability) => () => ability.stop?.(context)),
      () => running.app?.close(),
      () => beforeRemove?.(),
      instance.remove,
    ]);
  };

  try {
    await runParts(async (ability) => addVerbs(cogwork, (await ability.verbs?.(context)) ?? {}));
    await startApp();
    await runParts((ability) => ability.onReady?.(context));
  } catch (error) {
    await stop().catch(() => {});
    throw error;
  }
  return { cogwork, instance, stop };
};
