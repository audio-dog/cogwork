import { startCommand } from "./abilities/command.mjs";
import { gitEnvironment } from "./instance-git.mjs";

const address = "https://github.com/acme/example.git";

/**
 * @param {string} home The home folder of the instance.
 * @param {string} folder The folder that the clone makes.
 */
export const startClone = async (home, folder) =>
  startCommand("git", ["clone", "--progress", address, folder], { cwd: home, env: gitEnvironment(home) });
