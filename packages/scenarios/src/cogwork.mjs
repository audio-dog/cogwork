import { writeFile } from "node:fs/promises";
import path from "node:path";

import { test as base } from "@playwright/test";

import { copyControlStore } from "./control-store-copy.mjs";
import { namedRowsProblem } from "./declared-steps.ts";
import { findLiveHarness } from "./live-harness.mjs";
import { startCogwork } from "./start-cogwork.mjs";

/**
 * @typedef {object} FixtureVerbs
 * @property {(label: string) => Promise<void>} capture Saves a picture of the window. Each scenario
 *   gets a picture with the label `end` when it stops and the window shows.
 * @property {(rowId: string, body: () => Promise<void>) => Promise<void>} step Runs the part of the
 *   Scenario that shows one row, and saves a picture with the ID of the row as its label when
 *   the window shows.
 */

/** @typedef {import("./start-cogwork.mjs").Cogwork & FixtureVerbs} ScenarioCogwork */

const liveHarnessOf = async (name) => {
  const found = await findLiveHarness(name);
  if ("notRun" in found) throw new Error(found.notRun);
  return found.harness;
};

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
  // The name of a real Harness. Only `playwright.live.config.mjs` sets it, so `pnpm scenarios` has
  // no path to a real model call.
  liveHarness: [undefined, { option: true }],
  /** @type {[import("./start-cogwork.mjs").CogworkOptions, { option: true }]} */
  cogworkOptions: [{}, { option: true }],
  /** @type {import("@playwright/test").TestFixture<ScenarioCogwork, import("@playwright/test").PlaywrightWorkerArgs>} */
  cogwork: async ({ cogworkOptions, liveHarness, ranSteps }, provide, testInfo) => {
    const live = liveHarness === undefined ? undefined : await liveHarnessOf(liveHarness);
    const { cogwork, instance, stop } = await startCogwork({ ...cogworkOptions, live });
    const { dataFolder } = cogwork;
    const failed = () => testInfo.status !== testInfo.expectedStatus;
    const capture = async (label) => {
      const file = testInfo.outputPath(`${label}.png`);
      await cogwork.window.screenshot({ path: file });
      await testInfo.attach(label, { path: file, contentType: "image/png" });
    };
    // Chromium draws no picture of a hidden window, and Playwright then waits for it.
    const captureShownWindow = async (label) => {
      if (await cogwork.windowShows()) await capture(label);
    };
    const step = (rowId, body) =>
      base.step(rowId, async () => {
        await body();
        await captureShownWindow(rowId);
        ranSteps.push(rowId);
      });
    const attachLogs = async () => {
      await testInfo.attach("desktop log", { path: path.join(dataFolder, "cache/logs/main.log") });
      const network = testInfo.outputPath("network.json");
      await writeFile(
        network,
        JSON.stringify(
          {
            unanswered: [...cogwork.github.unanswered, ...cogwork.linear.unanswered],
            refused: instance.network.refused,
          },
          null,
          2,
        ),
      );
      await testInfo.attach("network", { path: network, contentType: "application/json" });
    };
    const keepControlStore = async () => {
      if (!failed() || live === undefined) return;
      await copyControlStore(dataFolder, testInfo.outputPath("data"));
    };
    try {
      await provide(Object.assign(cogwork, { capture, step }));
      // `prove` puts the pictures of the base and of the change with the same label in one row.
      await captureShownWindow("end");
      if (failed()) await attachLogs();
    } finally {
      await stop({ beforeRemove: keepControlStore });
    }
  },
});

export { expect } from "@playwright/test";
