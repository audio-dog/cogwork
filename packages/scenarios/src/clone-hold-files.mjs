import { readdirSync } from "node:fs";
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
  /**
   * Gives the process ID of the program that has the hold. A signal can end that program before it removes its file.
   *
   * @returns {number | undefined}
   */
  holder: () =>
    readdirSync(folder)
      .flatMap((name) => claimName.exec(name)?.slice(1) ?? [])
      .map(Number)
      .find((id) => isRunning(id)),
});
