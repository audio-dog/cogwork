import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export const writeDraggedFiles = async () => {
  const folder = await mkdtemp(path.join(os.tmpdir(), "cogwork-dragged-"));
  const paths = {
    folder,
    file: path.join(folder, "notes.txt"),
    subfolder: path.join(folder, "pictures"),
    missing: path.join(folder, "missing.txt"),
  };
  await mkdir(paths.subfolder);
  await writeFile(paths.file, "hello world");
  return paths;
};

/**
 * Adds two areas above the page of the app. The second one is below the part of the list that shows.
 *
 * @param {import("@playwright/test").Page} window
 */
export const addAreas = async (window) => {
  await window.evaluate(() => {
    globalThis.dragEvents = [];
    const list = document.createElement("div");
    list.style.cssText = "position: fixed; inset: 0; z-index: 2147483647; overflow: auto; background: white";
    const droppedOf = (item) => {
      const file = item.getAsFile();
      const { isDirectory } = item.webkitGetAsEntry();
      return isDirectory
        ? { name: file.name, isDirectory }
        : { name: file.name, isDirectory, size: file.size };
    };
    const areaOf = (name) => {
      const area = document.createElement("div");
      area.dataset.testid = name;
      area.style.cssText = "height: 120px; margin-bottom: 200vh";
      const record = (event, details) =>
        globalThis.dragEvents.push({ area: name, type: event.type, ...details });
      area.addEventListener("dragenter", (event) => record(event, { types: [...event.dataTransfer.types] }));
      area.addEventListener("dragover", (event) => {
        event.preventDefault();
        record(event, { types: [...event.dataTransfer.types] });
      });
      area.addEventListener("dragleave", (event) => record(event));
      area.addEventListener("drop", (event) => {
        event.preventDefault();
        record(event, { dropped: [...event.dataTransfer.items].map(droppedOf) });
      });
      return area;
    };
    list.append(areaOf("first"), areaOf("second"));
    document.body.append(list);
  });
  return { first: window.getByTestId("first"), second: window.getByTestId("second") };
};

/**
 * Gives the events since the last call.
 *
 * @param {import("@playwright/test").Page} window
 * @returns {Promise<ReadonlyArray<{ area: string, type: string, types?: string[], dropped?: object[] }>>}
 */
export const takeEvents = (window) => window.evaluate(() => globalThis.dragEvents.splice(0));

/**
 * @param {() => Promise<unknown>} call
 * @returns {Promise<string>}
 */
export const rejectionOf = (call) =>
  call().then(
    () => "The call did not reject.",
    (error) => error.message,
  );
