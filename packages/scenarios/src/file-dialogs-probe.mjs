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
 * Adds an `input` of the type `file` to the page of the app.
 *
 * @param {import("@playwright/test").Page} window
 * @param {{ id: string, webkitdirectory?: boolean }} attributes
 */
export const addFileInput = (window, attributes) =>
  window.evaluate((given) => {
    const input = Object.assign(document.createElement("input"), { type: "file", ...given });
    input.style.cssText = "position: fixed; inset: auto auto 0 0; z-index: 2147483647; pointer-events: auto";
    input.dataset.events = "";
    for (const type of ["cancel", "change"]) {
      input.addEventListener(type, () => {
        input.dataset.events = `${input.dataset.events} ${type}`.trim();
      });
    }
    document.body.append(input);
  }, attributes);

/**
 * Clicks the input, and waits for its next event.
 *
 * @param {import("@playwright/test").Page} window
 * @param {string} id
 * @returns {Promise<{ events: string, names: ReadonlyArray<string> }>} Each event since the input was added, and
 *   the names of its files.
 */
export const clickFileInput = async (window, id) => {
  const input = window.locator(`#${id}`);
  const before = await input.evaluate(({ dataset }) => dataset.events);
  await input.click();
  await window.locator(`#${id}:not([data-events="${before}"])`).waitFor({ timeout: 10_000 });
  return input.evaluate(({ dataset, files }) => ({
    events: dataset.events,
    names: [...files].map(({ name }) => name),
  }));
};
