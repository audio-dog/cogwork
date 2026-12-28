import { access } from "node:fs/promises";

import { ability } from "../ability.mjs";

/**
 * A drag of files and folders from outside the app.
 *
 * @typedef {object} FileDrag
 * @property {(locator: import("@playwright/test").Locator) => Promise<void>} over Scrolls the part into
 *   view, moves the files over its middle, and holds them there. A second `over` moves them to a
 *   different part.
 * @property {() => Promise<void>} leave Moves the files out of the window. They can go `over` a part again.
 *   Does nothing when the files are outside the window.
 * @property {() => Promise<void>} drop Drops the files at the place of the last `over`. Rejects when the
 *   files are outside the window. After the drop, each call of the handle rejects.
 */

/**
 * @typedef {object} DragFilesVerbs
 * @property {(paths: ReadonlyArray<string>) => Promise<FileDrag>} dragFiles Takes one or more absolute paths
 *   of files and folders. Rejects when a path does not exist. The app gets the real path of each one, as
 *   from the file manager.
 */

const copyLinkOrMove = 1 | 2 | 16;

const outside = { x: -1, y: -1 };

const middleOf = async (locator) => {
  await locator.scrollIntoViewIfNeeded();
  const { x, y, width, height } = await locator.boundingBox();
  return { x: x + width / 2, y: y + height / 2 };
};

const startDrag = (session, files) => {
  const drag = { place: undefined, dropped: false };
  const data = { items: [], files, dragOperationsMask: copyLinkOrMove };
  const send = (type, place) => session.send("Input.dispatchDragEvent", { type, ...place, data });
  const requireFiles = () => {
    if (drag.dropped) throw new Error("The files are dropped already.");
  };
  return {
    over: async (locator) => {
      requireFiles();
      const place = await middleOf(locator);
      // Chromium gives a part that the files reach only `dragenter`. The next `dragOver` gives it `dragover`.
      await send(drag.place === undefined ? "dragEnter" : "dragOver", place);
      await send("dragOver", place);
      drag.place = place;
    },
    leave: async () => {
      requireFiles();
      if (drag.place === undefined) return;
      // `dragCancel` alone gives the page no event. The `dragOver` outside the page gives it `dragleave`.
      await send("dragOver", outside);
      await send("dragCancel", outside);
      drag.place = undefined;
    },
    drop: async () => {
      requireFiles();
      if (drag.place === undefined) throw new Error("The files are outside the window.");
      await send("drop", drag.place);
      drag.dropped = true;
    },
  };
};

export default ability({
  verbs: (context) => ({
    dragFiles: async (paths) => {
      await Promise.all(paths.map((file) => access(file)));
      const { window } = context;
      return startDrag(await window.context().newCDPSession(window), paths);
    },
  }),
});
