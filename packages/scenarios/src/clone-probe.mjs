import { spawn } from "node:child_process";
import { once } from "node:events";

import { gitEnvironment } from "./instance-git.mjs";
import { isRunning } from "./is-running.mjs";

const timeout = 60_000;

/**
 * Starts `git clone --progress` of `acme/example` with the home folder of an instance, in a process group of its own.
 *
 * @param {string} home
 * @param {string} folder The folder that the clone makes.
 */
export const startClone = async (home, folder) => {
  const clone = spawn("git", ["clone", "--progress", "https://github.com/acme/example.git", folder], {
    cwd: home,
    env: gitEnvironment(home),
    stdio: ["ignore", "ignore", "pipe"],
    detached: true,
    timeout,
  });
  const written = [];
  clone.stderr.setEncoding("utf8").on("data", (text) => written.push(text));
  const closed = once(clone, "close");
  await once(clone, "spawn");
  const runs = () => clone.exitCode === null && clone.signalCode === null;
  return {
    /** What the clone wrote to its error output until now. */
    output: () => written.join(""),
    runs,
    /** @returns {Promise<number | null>} The exit code, after the clone wrote all its output. */
    ended: async () => {
      const [exitCode] = await closed;
      return exitCode;
    },
    cancel: () => {
      clone.kill();
    },
    /** Sends the signal to each program of the clone too, as the daemon does for a command. */
    cancelGroup: () => {
      if (runs()) process.kill(-clone.pid);
    },
    /** Tells if a program of the clone runs. The one of the fixture can stay when the clone ended. */
    groupRuns: () => isRunning(-clone.pid),
  };
};
