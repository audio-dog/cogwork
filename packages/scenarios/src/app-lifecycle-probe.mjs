import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";

import { clockFileOf, daemonIdFileOf } from "./clock.mjs";

const run = promisify(execFile);

const timeout = 30_000;

const preload = new URL("./clock-preload.mjs", import.meta.url).href;

/**
 * @param {string} instanceFolder
 * @returns {Promise<number>}
 */
export const readDaemonId = async (instanceFolder) =>
  Number(await readFile(daemonIdFileOf(instanceFolder), "utf8"));

/**
 * Runs a Node program with the clock script and with no wrapper, as a command of the CLI gets it.
 *
 * @param {string} instanceFolder
 */
export const runProgramWithClock = async (instanceFolder) => {
  await run(process.execPath, [`--import=${preload}`, "--eval", ""], {
    env: { ...process.env, COGWORK_SCENARIO_CLOCK: clockFileOf(instanceFolder) },
    timeout,
  });
};

/**
 * Turns "Close to hide" off on the page General of Settings, which is open.
 *
 * @param {import("@playwright/test").Page} window
 */
export const turnCloseToHideOff = async (window) => {
  await window.getByRole("switch", { name: "Close to hide", checked: true }).click();
  // The switch changes when the main process has the value.
  await window.getByRole("switch", { name: "Close to hide", checked: false }).waitFor();
};

/** @param {import("@playwright/test").ElectronApplication} app */
export const refuseQuit = (app) =>
  app.evaluate((electron) => {
    electron.app.on("will-quit", (event) => event.preventDefault());
  });
