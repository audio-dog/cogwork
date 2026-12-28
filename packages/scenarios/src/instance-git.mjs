import { execFile } from "node:child_process";
import { stat } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);

const requireFolder = async (folder) => {
  const found = path.isAbsolute(folder) ? await stat(folder).catch(() => undefined) : undefined;
  if (!found?.isDirectory())
    throw new Error(`Git needs the absolute path of a folder that exists. It got ${JSON.stringify(folder)}.`);
};

/** @param {string} home The home folder of the instance. */
export const gitEnvironment = (home) => ({
  HOME: home,
  PATH: process.env.PATH,
  GIT_CONFIG_NOSYSTEM: "1",
  // OpenSSH finds the keys of the person through the account and not through `HOME`. The fake remotes are folders.
  GIT_ALLOW_PROTOCOL: "file",
});

/**
 * Gives the function `cogwork.git` for a home folder.
 *
 * @param {string} home The home folder of the instance.
 * @param {Record<string, string>} [variables] More variables for Git.
 */
export const gitOf = (home, variables = {}) => {
  const env = { ...variables, ...gitEnvironment(home) };
  /**
   * @param {string} folder
   * @param {ReadonlyArray<string>} args
   * @returns {Promise<string>}
   */
  return async (folder, ...args) => {
    await requireFolder(folder);
    try {
      const { stdout } = await run("git", args, { cwd: folder, env });
      return stdout.trim();
    } catch (error) {
      throw new Error(`\`git ${args.join(" ")}\` ended with the code ${error.code}: ${error.stderr.trim()}`, {
        cause: error,
      });
    }
  };
};
