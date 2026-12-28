import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { ability } from "../ability.mjs";

/**
 * @typedef {object} DownloadsVerbs
 * @property {() => Promise<ReadonlyArray<{ name: string, text: string }>>} downloads The files that the window
 *   downloaded, in the order in which the downloads started: the file name that the app gave, and the content
 *   as UTF-8 text. It waits for a download that is in progress, and not for one that did not start, so repeat
 *   the read after a click: `await expect.poll(() => cogwork.downloads()).toEqual([...])`. A download that
 *   failed or was cancelled is not in the list. It rejects while the app does not run.
 */

const filesOf = ({ folder }) => ({
  downloadsFolder: path.join(folder, "downloads"),
  completedFile: path.join(folder, "completed-downloads.jsonl"),
});

const keepDownloads = ({ app }, { downloadsFolder, completedFile }) => {
  const fs = process.getBuiltinModule("node:fs");
  const { join } = process.getBuiltinModule("node:path");
  const ends = [];
  globalThis.cogworkDownloadEnds = ends;

  const keep = (_event, item) => {
    const number = fs.readdirSync(downloadsFolder).length + 1;
    const name = item.getFilename();
    const folder = join(downloadsFolder, String(number));
    fs.mkdirSync(folder);
    item.setSavePath(join(folder, name));

    const { promise, resolve } = Promise.withResolvers();
    ends.push(promise);
    // Electron sends no `done` for a download that failed and that it can resume.
    item.on("updated", (_updated, state) => {
      if (state === "interrupted") resolve();
    });
    item.once("done", (_done, state) => {
      if (state === "completed") fs.appendFileSync(completedFile, `${JSON.stringify({ number, name })}\n`);
      resolve();
    });
  };

  app.once("web-contents-created", (_event, { session }) => session.on("will-download", keep));
};

const readCompleted = async (file) =>
  (await readFile(file, "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .toSorted((one, other) => one.number - other.number);

export default ability({
  prepare: async (instance) => {
    const { downloadsFolder, completedFile } = filesOf(instance);
    await mkdir(downloadsFolder);
    await writeFile(completedFile, "");
  },
  onStart: (app, { instance }) => app.evaluate(keepDownloads, filesOf(instance)),
  verbs: (context) => ({
    downloads: async () => {
      const { downloadsFolder, completedFile } = filesOf(context.instance);
      await context.app.evaluate(() => Promise.all(globalThis.cogworkDownloadEnds));
      return Promise.all(
        (await readCompleted(completedFile)).map(async ({ number, name }) => ({
          name,
          text: await readFile(path.join(downloadsFolder, String(number), name), "utf8"),
        })),
      );
    },
  }),
});
