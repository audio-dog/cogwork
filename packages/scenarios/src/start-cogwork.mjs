import { writeFile } from "node:fs/promises";

import { Effect } from "effect";

import { loadAbilities } from "./ability.mjs";
import { makeAppLifecycle } from "./app-lifecycle.mjs";
import { sendCommand } from "./daemon-client.ts";
import { gitOf } from "./instance-git.mjs";
import { prepareInstance } from "./instance.mjs";
import { fakeHarness } from "./live-harness.mjs";

/**
 * The verbs of an ability are in the typedef of its file in `abilities/`, except `now`, `moveClock`,
 * `resizeWindow`, `setColorScheme` and `systemCalls`, which each test gets.
 *
 * @typedef {object} Cogwork
 * @property {import("@playwright/test").Page} window The window of the present start of the desktop app. Read it
 *   again after `start`, and keep no old value. It throws while the app does not run. After `closeWindow` it is the
 *   same window, which is hidden.
 * @property {() => Promise<void>} quit Closes the app as a person does, and ends when the app process and the daemon
 *   process ended. When the start did not end yet, it waits for that first, 10 seconds at most. It does nothing
 *   while the app does not run. After 30 seconds with no end it rejects, and the end of the Scenario stops the
 *   processes.
 * @property {() => Promise<void>} start Starts the app again with the same folders, the same clock and the same
 *   fakes, and ends when the first window loaded and shows. It does not write `dataFiles` or `homeFiles` again. It
 *   rejects while the app runs. Before it, a Scenario can change a file, remove a folder or move the clock.
 * @property {() => Promise<void>} restart Calls `quit` and then `start`.
 * @property {() => Promise<void>} closeWindow Closes the window as its close button does. "Close to hide" is on at the
 *   first start: the window is then hidden, and the app, the daemon and the Harness process run on. When the
 *   Scenario turned it off, the app quits, and the call ends as `quit` does. It does nothing for a hidden window, and
 *   it rejects while the app does not run.
 * @property {() => Promise<void>} openWindow Shows the window as a click on the icon of the app does, and ends when it
 *   shows. It does nothing for a window that shows, and it rejects while the app does not run.
 * @property {() => Promise<boolean>} windowShows Tells if the window shows. It is false while the app does not run.
 * @property {(signal?: "SIGTERM" | "SIGKILL") => Promise<void>} stopDaemon Sends the signal (SIGTERM when absent) to the
 *   daemon process. The desktop app starts the daemon again by itself, the window stays open, and the call ends when
 *   the new daemon answers. The app does that 3 times at most in one start, so the fourth call in a start rejects and
 *   sends no signal. It also rejects while the app does not run.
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
 * @property {(turn: { result: object | null }) => Promise<void>} scriptTurn In a live run, the real
 *   model gives the result, and this does nothing.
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
 * @property {() => Promise<ReadonlyArray<import("./abilities/system-calls.mjs").SystemCall>>} systemCalls Gives each
 *   call of the kinds below, from the start of the instance, in the order of the calls. None of them reaches the
 *   machine. It works also while the app does not run, and in a live run. The app gets "granted" for the permission
 *   of notifications, and the last request for the login setting. The limits:
 *   - A write of the window to the clipboard that the app does not wait for can come after a later `openExternal`.
 *   - A different call reaches the machine, with no entry: a copy or a paste with a key, a `mailto:` link with no
 *     new window, or `app.dock.setBadge`. `system-calls-preload.mjs` holds the calls of Electron that the fixture
 *     replaces, and `abilities/clipboard.mjs` holds the reads of the clipboard.
 *   - In `pnpm scenarios:open`, the fixture replaces only the programs.
 *
 *   The kinds:
 *   - `openExternal`: a link opens in the browser (`url`).
 *   - `openPath`: a file opens with the default program of the system (`path`).
 *   - `showItemInFolder`: a file or a folder shows in the file manager (`path`).
 *   - `notification`: a notification shows (`title`, `body`). `await entry.click()` clicks it.
 *   - `badge`: the number on the icon of the app (`count`).
 *   - `loginItem`: a request to start Cogwork at login, or not to start it (`openAtLogin`).
 *   - `clipboard`: a write to the clipboard, also by `cogwork.copy` or `cogwork.cut` (`text`; `html`; `types` of a
 *     `write`; `image` with `type` and `bytes`).
 *   - `program`: a program of the fixture starts or ends (`program`, `event`, `args`, `cwd`).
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

// The time of the pictures of the prototypes (UP-14), so that a picture of a built screen compares with them.
const defaultStartTime = "2026-12-16T10:00:00Z";

// `cogwork.mjs` adds these to `cogwork` after the start.
const fixtureParts = ["capture", "step"];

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
  const runParts = async (run) => {
    for (const ability of abilities) await run(ability);
  };
  const lifecycle = makeAppLifecycle({
    instance,
    onStart: (app) => runParts((ability) => ability.onStart?.(app, context)),
    onWindow: (window) => runParts((ability) => ability.onWindow?.(window, context)),
  });
  const { present } = lifecycle;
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
    ...lifecycle.verbs,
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

  const state = { stopped: false };
  const stop = async ({ beforeRemove } = {}) => {
    if (state.stopped) return;
    state.stopped = true;
    await runEach([
      ...lifecycle.windowErrors.map((error) => () => Promise.reject(error)),
      ...abilities.map((ability) => () => ability.stop?.(context)),
      lifecycle.end,
      () => beforeRemove?.(),
      instance.remove,
    ]);
  };

  try {
    await runParts(async (ability) => addVerbs(cogwork, (await ability.verbs?.(context)) ?? {}));
    await lifecycle.verbs.start();
    await runParts((ability) => ability.onReady?.(context));
  } catch (error) {
    await stop().catch(() => {});
    throw error;
  }
  return { cogwork, instance, stop };
};
