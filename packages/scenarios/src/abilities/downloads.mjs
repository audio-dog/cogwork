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
  downloads: path.join(folder, "downloads"),
  completed: path.join(folder, "completed-downloads.jsonl"),
});

const keepDownloads = ({ app }, { downloads, completed }) => {
  const fs = process.getBuiltinModule("node:fs");
  const { join } = process.getBuiltinModule("node:path");
  const sessions = new WeakSet();
  const inProgress = new Set();
  globalThis.cogworkDownloadsInProgress = inProgress;

  const keep = (_event, item) => {
    const number = fs.readdirSync(downloads).length + 1;
    const name = item.getFilename();
    const folder = join(downloads, String(number));
    fs.mkdirSync(folder);
    item.setSavePath(join(folder, name));

    const ended = Promise.withResolvers();
    inProgress.add(ended.promise);
    const end = () => {
      inProgress.delete(ended.promise);
      ended.resolve();
    };
    // Electron sends no `done` for a download that failed and that it can resume.
    item.on("updated", (_updated, state) => {
      if (state === "interrupted") end();
    });
    item.once("done", (_done, state) => {
      if (state === "completed") fs.appendFileSync(completed, `${JSON.stringify({ number, name })}\n`);
      end();
    });
  };

  app.on("web-contents-created", (_event, { session }) => {
    if (sessions.has(session)) return;
    sessions.add(session);
    session.on("will-download", keep);
  });
};

const readCompleted = async (file) =>
  (await readFile(file, "utf8"))
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .toSorted((one, other) => one.number - other.number);

export default ability({
  prepare: async (instance) => {
    const { downloads, completed } = filesOf(instance);
    await mkdir(downloads);
    await writeFile(completed, "");
  },
  onStart: (app, { instance }) => app.evaluate(keepDownloads, filesOf(instance)),
  verbs: (context) => ({
    downloads: async () => {
      const { downloads, completed } = filesOf(context.instance);
      await context.app.evaluate(() => Promise.all(globalThis.cogworkDownloadsInProgress));
      return Promise.all(
        (await readCompleted(completed)).map(async ({ number, name }) => ({
          name,
          text: await readFile(path.join(downloads, String(number), name), "utf8"),
        })),
      );
    },
  }),
});
