import { cp, writeFile } from "node:fs/promises";
import path from "node:path";

import { test as base } from "@playwright/test";

import { prepareInstance } from "./instance.mjs";
import { fakeHarness, findLiveHarness } from "./live-harness.mjs";

/**
 * @typedef {object} Cogwork
 * @property {import("@playwright/test").Page} window The window of a desktop app that started on a
 *   new Data folder.
 * @property {(label: string) => Promise<void>} capture Saves a picture of the window. Each scenario
 *   gets a picture with the label `end` when it stops.
 * @property {string} dataFolder The Data folder of the instance.
 * @property {import("./fake-github.mjs").FakeGitHub} github
 * @property {(folder: string) => Promise<void>} chooseFolder Playwright cannot operate a native dialog.
 * @property {(turn: { result: object | null }) => Promise<void>} scriptTurn In a live run, the real
 *   model gives the result, and this does nothing.
 * @property {{ name: string, label: string }} harness The Harness that the Scenario drives: its name in
 *   the app, and its label in the window.
 * @property {number} turnTimeout The time in milliseconds that a step can wait for a turn of the Harness.
 */

// A crash dump of the app holds its environment, and that can hold a key. So a failed live run keeps
// only the Control store.
const isControlStore = (dataFolder) => (file) =>
  file === dataFolder || /^control\.db(-wal|-shm)?$/.test(path.basename(file));

const liveHarnessOf = async (name) => {
  const found = await findLiveHarness(name);
  if ("notRun" in found) throw new Error(found.notRun);
  return found.harness;
};

export const test = base.extend({
  // The name of a real Harness. Only `playwright.live.config.mjs` sets it, so `pnpm scenarios` has
  // no path to a real model call.
  liveHarness: [undefined, { option: true }],
  /** @type {import("@playwright/test").TestFixture<Cogwork, import("@playwright/test").PlaywrightWorkerArgs>} */
  cogwork: async ({ playwright, liveHarness }, provide, testInfo) => {
    const live = liveHarness === undefined ? undefined : await liveHarnessOf(liveHarness);
    const instance = await prepareInstance(live);
    const app = await playwright._electron.launch(instance.launch);
    const window = await app.firstWindow();
    // The window opens below the pointer of the person. A move of that pointer ends a hover that the
    // Scenario made, so the window takes no pointer event of the screen. The pointer of Playwright
    // does not come from the screen.
    await app.evaluate(({ BrowserWindow }) => {
      for (const open of BrowserWindow.getAllWindows()) open.setIgnoreMouseEvents(true);
    });
    const capture = async (label) => {
      const file = testInfo.outputPath(`${label}.png`);
      await window.screenshot({ path: file });
      await testInfo.attach(label, { path: file, contentType: "image/png" });
    };
    const { dataFolder } = instance;
    const chooseFolder = (folder) =>
      app.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
      }, folder);
    const scriptTurn = (turn) => writeFile(instance.turn, JSON.stringify(turn));
    const settings =
      live === undefined
        ? { harness: fakeHarness, turnTimeout: 60_000 }
        : { harness: { name: live.name, label: live.label }, turnTimeout: 600_000 };
    await provide({
      window,
      capture,
      dataFolder,
      github: instance.github,
      chooseFolder,
      scriptTurn,
      ...settings,
    });
    // `prove` puts the pictures of the base and of the change with the same label in one row.
    await capture("end");
    const failed = testInfo.status !== testInfo.expectedStatus;
    if (failed) {
      await testInfo.attach("desktop log", { path: path.join(dataFolder, "cache/logs/main.log") });
      const network = testInfo.outputPath("network.json");
      await writeFile(
        network,
        JSON.stringify(
          { unanswered: instance.github.unanswered, refused: instance.network.refused },
          null,
          2,
        ),
      );
      await testInfo.attach("network", { path: network, contentType: "application/json" });
    }
    await app.close();
    try {
      if (failed && live !== undefined) {
        await cp(dataFolder, testInfo.outputPath("data"), {
          recursive: true,
          filter: isControlStore(dataFolder),
        });
      }
    } finally {
      await instance.remove();
    }
  },
});

export { expect } from "@playwright/test";
