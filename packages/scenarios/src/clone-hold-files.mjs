import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { isRunning } from "./is-running.mjs";

const claimName = /^claimed-by-(\d+)$/;

/**
 * The files that the fixture and `clone-hold-hook.mjs` share. The program of a clone claims the hold when it renames
 * `hold` to `claimedBy(<its process ID>)`, so only one clone gets the hold.
 *
 * @param {string} folder
 */
export const cloneHoldFiles = (folder) => ({
  hold: path.join(folder, "hold.json"),
  release: path.join(folder, "release.json"),
  /** @param {number} id */
  claimedBy: (id) => path.join(folder, `claimed-by-${id}`),
  isClaimed: () =>
    readdirSync(folder).some((name) => {
      const [, id] = claimName.exec(name) ?? [];
      return id !== undefined && isRunning(Number(id));
    }),
});

/**
 * @param {string} file
 * @returns {any} `undefined` for a file that is not there.
 */
export const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return undefined;
    throw error;
  }
};
