import { existsSync, rmSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";

import { replaceFile } from "./clock.mjs";
import { cloneHoldFiles } from "./clone-hold-files.mjs";
import { waitUntil } from "./wait-until.mjs";

const program = path.join(import.meta.dirname, "clone-hold-hook.mjs");
const places = ["start", "part"];
const endDeadline = "5 seconds";

/**
 * The hold of a clone from the fake GitHub (AS-2348). Git starts `clone-hold-hook.mjs` in the place of
 * `git pack-objects` for each clone and fetch.
 *
 * @param {string} folder A new folder for the files that the fixture and the program share.
 */
export const makeCloneHold = async (folder) => {
  await mkdir(folder);
  const { hold, release, isClaimed } = cloneHoldFiles(folder);

  const requireNoHold = () => {
    if (existsSync(hold)) throw new Error("`holdClone` set a hold already, and no clone came to it yet.");
  };

  const verbs = {
    holdClone: async ({ after } = {}) => {
      if (!places.includes(after))
        throw new Error(
          `The key \`after\` of \`holdClone\` is "start" or "part". It is ${JSON.stringify(after)}.`,
        );
      requireNoHold();
      if (isClaimed()) {
        await waitUntil(() => !isClaimed(), endDeadline, "The clone that is on hold did not end");
        requireNoHold();
      }
      // A clone that ends at the moment of a release leaves the file of the release.
      rmSync(release, { force: true });
      replaceFile(hold, JSON.stringify({ after }));
    },
    releaseClone: async ({ error } = {}) => {
      if (!existsSync(hold) && !isClaimed())
        throw new Error("`releaseClone` needs a hold. Call `holdClone` before it.");
      await waitUntil(isClaimed, "60 seconds", "No clone came to the hold");
      replaceFile(release, JSON.stringify({ error }));
      await waitUntil(() => !isClaimed(), endDeadline, "The clone did not leave the hold");
    },
  };

  const gitSettings = [
    "[uploadpack]",
    `\tpackObjectsHook = "exec '${process.execPath}' '${program}' '${folder}'"`,
    // Git sees that a client is gone when it writes to it, and it writes this often to a client that waits.
    "\tkeepAlive = 1",
  ];

  return { verbs, gitSettings };
};
