import { appendFile, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { processTree } from "./start-cogwork-probe.mjs";
import { applicationOf } from "./start-cogwork.mjs";

const moduleUrl = (file) => JSON.stringify(new URL(file, import.meta.url).href);

const actsFileOf = (folder) => path.join(folder, "acts.jsonl");

/**
 * What the function of a test read from the object `cogwork` that it got.
 *
 * @typedef {object} Act
 * @property {string} title The title of the window.
 * @property {number} projects The number of Projects that the daemon has.
 * @property {string} instanceFolder
 * @property {ReadonlyArray<number>} processes The app and each process below it.
 */

/**
 * @param {string} folder
 * @param {import("./start-cogwork.mjs").Cogwork} cogwork
 */
export const recordAct = async (folder, cogwork) => {
  const { workspaces } = await cogwork.send("GetStatus");
  const act = {
    title: await cogwork.window.title(),
    projects: workspaces.length,
    instanceFolder: cogwork.instanceFolder,
    processes: await processTree(applicationOf(cogwork).process().pid),
  };
  await appendFile(actsFileOf(folder), `${JSON.stringify(act)}\n`);
};

/** @type {typeof recordAct} */
export const recordActAndReject = async (folder, cogwork) => {
  await recordAct(folder, cogwork);
  throw new Error("The act of the test failed.");
};

/**
 * Makes a folder for the option `abilityFolder`. Its one ability is `welcomePageAbility` with the function `finish`,
 * which is an export of this file.
 *
 * @param {typeof recordAct} finish
 */
export const writeWelcomePageFolder = async (finish) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-welcome-page-"));
  const abilityFile = `
import { welcomePageAbility } from ${moduleUrl("./abilities/welcome-page.mjs")};
import { ${finish.name} } from ${moduleUrl("./welcome-page-probe.mjs")};

export default welcomePageAbility((cogwork) => ${finish.name}(${JSON.stringify(folder)}, cogwork));
`;
  await writeFile(actsFileOf(folder), "");
  await writeFile(path.join(folder, "welcome-page-of-the-test.mjs"), abilityFile);
  return folder;
};

/**
 * @param {string} folder
 * @returns {Promise<ReadonlyArray<Act>>}
 */
export const readActs = async (folder) =>
  (await readFile(actsFileOf(folder), "utf8")).split("\n").filter(Boolean).map(JSON.parse);
