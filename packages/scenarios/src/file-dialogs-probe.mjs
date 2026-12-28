import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

/** @param {ReadonlyArray<string>} names */
export const writeFiles = async (names) => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-files-"));
  const files = names.map((name) => path.join(folder, name));
  await Promise.all(files.map((file) => writeFile(file, "")));
  return { folder, files };
};

/**
 * @param {import("@playwright/test").Page} window
 * @param {{ id: string, webkitdirectory?: boolean }} attributes
 */
export const addFileInput = (window, attributes) =>
  window.evaluate((given) => {
    const input = Object.assign(document.createElement("input"), { type: "file", ...given });
    input.style.cssText = "position: fixed; inset: auto auto 0 0; z-index: 2147483647; pointer-events: auto";
    const events = [];
    for (const type of ["cancel", "change"]) {
      input.addEventListener(type, () => {
        events.push(type);
        input.dataset.events = events.join(" ");
        input.dataset.eventCount = events.length;
      });
    }
    document.body.append(input);
  }, attributes);

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} id
 */
export const clickFileInput = (window, id) => window.locator(`#${id}`).click();

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} id
 * @param {number} eventCount The number of events to wait for, from when the input was added.
 * @returns {Promise<{ events: string, names: ReadonlyArray<string> }>}
 */
export const readFileInput = async (window, id, eventCount) => {
  const input = window.locator(`#${id}[data-event-count="${eventCount}"]`);
  await input.waitFor({ timeout: 10_000 });
  return input.evaluate(({ dataset, files }) => ({
    events: dataset.events,
    names: [...files].map(({ name }) => name),
  }));
};
