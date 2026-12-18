import { writeFile } from "node:fs/promises";
import path from "node:path";

import { test as base } from "@playwright/test";

import { namedRowsProblem } from "./declared-steps.ts";
import { prepareInstance } from "./instance.mjs";

/**
 * @typedef {object} Cogwork
 * @property {import("@playwright/test").Page} window The window of a desktop app that started on a
 *   new Data folder.
 * @property {(label: string) => Promise<void>} capture Saves a picture of the window. Each scenario
 *   gets a picture with the label `end` when it stops.
 * @property {(rowId: string, body: () => Promise<void>) => Promise<void>} step Runs the part of the
 *   Scenario that shows one row, and saves a picture with the ID of the row as its label.
 * @property {string} dataFolder The Data folder of the instance.
 * @property {import("./fake-github.mjs").FakeGitHub} github
 * @property {(folder: string) => Promise<void>} chooseFolder Playwright cannot operate a native dialog.
 * @property {(turn: { result: object | null }) => Promise<void>} scriptTurn
 */

export const test = base.extend({
  // An automatic fixture, so that the check also runs for a Scenario that does not use `cogwork`.
  // Playwright refuses a first parameter that is not a destructuring pattern, and the lint rules
  // refuse an empty one. `playwright` exists one time for each worker, so it costs nothing here.
  ranSteps: [
    async ({ playwright: _playwright }, provide, testInfo) => {
      const ranSteps = [];
      await provide(ranSteps);
      const isDeclaredStep = ({ type, description }) => type === "step" && description !== undefined;
      const problem = namedRowsProblem({
        status: testInfo.status,
        tags: testInfo.tags,
        declaredSteps: testInfo.annotations.filter(isDeclaredStep).map(({ description }) => description),
        ranSteps,
      });
      if (problem !== undefined) throw new Error(problem);
    },
    { auto: true },
  ],
  /** @type {import("@playwright/test").TestFixture<Cogwork, import("@playwright/test").PlaywrightWorkerArgs>} */
  cogwork: async ({ playwright, ranSteps }, provide, testInfo) => {
    const instance = await prepareInstance();
    const app = await playwright._electron.launch(instance.launch);
    const window = await app.firstWindow();
    const capture = async (label) => {
      const file = testInfo.outputPath(`${label}.png`);
      await window.screenshot({ path: file });
      await testInfo.attach(label, { path: file, contentType: "image/png" });
    };
    const step = (rowId, body) =>
      base.step(rowId, async () => {
        await body();
        await capture(rowId);
        ranSteps.push(rowId);
      });
    const { dataFolder } = instance;
    const chooseFolder = (folder) =>
      app.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
      }, folder);
    const scriptTurn = (turn) => writeFile(instance.turn, JSON.stringify(turn));
    await provide({
      window,
      capture,
      step,
      dataFolder,
      github: instance.github,
      chooseFolder,
      scriptTurn,
    });
    // `prove` puts the pictures of the base and of the change with the same label in one row.
    await capture("end");
    if (testInfo.status !== testInfo.expectedStatus) {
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
    await instance.remove();
  },
});

export { expect } from "@playwright/test";
