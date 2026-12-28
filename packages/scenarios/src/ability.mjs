import { readdir } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * @typedef {object} AbilityContext
 * @property {import("./instance.mjs").Instance} instance
 * @property {import("./start-cogwork.mjs").CogworkOptions} options
 * @property {import("./live-harness.mjs").LiveHarness} [live]
 * @property {import("./start-cogwork.mjs").Cogwork} cogwork Has the verbs of each ability.
 * @property {import("@playwright/test").ElectronApplication} app The present start of the app. Throws while the app does not run.
 * @property {import("@playwright/test").Page} window The window of the present start. Throws while the app does not run.
 */

/**
 * @typedef {object} Ability
 * @property {(instance: import("./instance.mjs").Instance, options: import("./start-cogwork.mjs").CogworkOptions) => unknown} [prepare]
 *   Runs one time, before the first start of the app. It can write files, add hosts with
 *   `instance.addHosts`, and give `dataFolder`, `path`, `env` and `args` a new value.
 *   `pnpm scenarios:open` runs this part too, in plain Node, so the file and its imports must load there.
 * @property {(app: import("@playwright/test").ElectronApplication, context: AbilityContext) => unknown} [onStart]
 *   Runs in each start of the app, before the code of the app gets the event `ready`.
 * @property {(window: import("@playwright/test").Page, context: AbilityContext) => unknown} [onWindow]
 *   Runs for each new window, before the first script of the page of the app.
 * @property {(context: AbilityContext) => object | Promise<object>} [verbs]
 *   Runs one time, before the first start of the app. Gives the functions that `cogwork` gets.
 * @property {(context: AbilityContext) => unknown} [onReady]
 *   Runs one time, when the first window of the first start loaded.
 * @property {(context: AbilityContext) => unknown} [stop]
 *   Runs at the end of the Scenario or the test, before the app closes. The app can have ended before: `context.app`
 *   then throws.
 */

/** @param {Ability} parts */
export const ability = (parts) => parts;

const abilitiesOf = async (folder) => {
  const files = (await readdir(folder)).filter((name) => name.endsWith(".mjs")).toSorted();
  const modules = await Promise.all(files.map((file) => import(pathToFileURL(path.join(folder, file)).href)));
  return modules.map((module) => module.default);
};

/**
 * @param {string} [abilityFolder] One more folder, which only a test of the module gives.
 * @returns {Promise<ReadonlyArray<Ability>>}
 */
export const loadAbilities = async (abilityFolder) => {
  const folders = [path.join(import.meta.dirname, "abilities"), abilityFolder].filter(Boolean);
  return (await Promise.all(folders.map(abilitiesOf))).flat();
};
