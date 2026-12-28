import path from "node:path";

import { ability } from "../ability.mjs";

/**
 * The two options hold for each start of the app of the instance, also in a live run.
 *
 * @typedef {object} EnvironmentOptions
 * @property {Record<string, string>} [env] More variables for the desktop app, from the name to the text:
 *   `{ SHELL: "/bin/zsh" }`. The daemon gets them from the app. Nothing comes from the environment of the person:
 *   with no option, `SHELL` has no value. A name that the fixture sets itself stops the start with an error, for
 *   example `HOME`, `PATH`, `TZ`, `COGWORK_HOME` or `HTTPS_PROXY`. The daemon has its own `NODE_OPTIONS`, for the clock.
 * @property {"home"} [dataFolder] Puts the Data folder at `.cogwork` in the home folder of the instance. With no
 *   option it is the folder `data` of the instance folder. `cogwork.dataFolder` gives the path in each case, and the
 *   files of `dataFiles` go into that folder.
 */

const requireFreeNames = (env, isTaken) => {
  const taken = Object.keys(env).find(isTaken);
  if (taken !== undefined)
    throw new Error(`The option \`env\` cannot have the variable ${taken}. The fixture sets it.`);
};

export default ability({
  prepare: (instance, { env = {}, dataFolder }) => {
    if (dataFolder !== undefined && dataFolder !== "home")
      throw new Error(`The option \`dataFolder\` is "home" or absent. It got ${JSON.stringify(dataFolder)}.`);
    requireFreeNames(env, (name) => Object.hasOwn(instance.env, name));
    instance.env = { ...instance.env, ...env };
    if (dataFolder === "home") instance.dataFolder = path.join(instance.home, ".cogwork");
  },
  // The fixture and the abilities after this one can set a variable after `prepare`, and their value wins.
  onStart: (_app, { instance, options }) => {
    const { env = {} } = options;
    requireFreeNames(env, (name) => instance.launch.env[name] !== env[name]);
  },
});
