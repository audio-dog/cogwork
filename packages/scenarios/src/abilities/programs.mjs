import {
  accessSync,
  constants,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  statSync,
  symlinkSync,
} from "node:fs";
import path from "node:path";

import { ability } from "../ability.mjs";

/**
 * The two options hold for each start of the app of the instance, also in a live run. The `PATH` is: the folders of
 * `path.first`, the folder `bin` of the instance, the system folders or the folder of links, the folders of
 * `path.last`.
 *
 * @typedef {object} ProgramsOptions
 * @property {{ without: ReadonlyArray<string> }} [programs] The names of the programs that the machine of the
 *   instance does not have: `{ without: ["git"] }`. The instance then has one folder with a link to each other
 *   program of the system folders, in place of these folders, also with an empty list. A name that no system folder
 *   has changes nothing.
 * @property {{ first?: ReadonlyArray<string>, last?: ReadonlyArray<string> }} [path] More folders of the `PATH`, as
 *   paths below the home folder of the instance: `{ first: [".local/bin"], last: ["tools"] }`. The fixture makes each
 *   folder. A path that is absolute or has `..` stops the start with an error. In a live run, give no path at or below
 *   a link to the sign-in of the person.
 */

/**
 * @typedef {object} ProgramsVerbs
 * @property {(name: string, present: boolean) => Promise<void>} program Puts a program into the `PATH` (`true`) or
 *   takes it out (`false`), and ends when that is done. The app does not start again: a line that needs a new read of
 *   the `PATH` causes it as a person does. It does nothing when the program has that state.
 *   - For a program that the fixture put into the folder `bin` of the instance, such as `claude`, it needs no option.
 *   - For a program of the system folders, such as `git`, the test needs the option `programs`, also with an empty
 *     list. With no such option it rejects.
 *   - When the two places have the name, the call is about the one in `bin`. Without it, the name then finds the
 *     program of the system folders, so a test that needs neither gives the name to `programs.without` too.
 *   - It rejects for a name that no place has.
 * @property {(name: string) => void} needsProgram Throws when no folder of the `PATH` of the instance has the program.
 *   Call it before the step that runs a program of the machine, such as `python3`. It gives no Promise.
 */

const systemFolders = new WeakMap();

const systemFoldersOf = (instance) => {
  if (!systemFolders.has(instance)) {
    const isOfMachine = (folder) => !folder.startsWith(`${instance.folder}/`);
    systemFolders.set(instance, instance.path.filter(isOfMachine));
  }
  return systemFolders.get(instance);
};

const isProgram = (file) => {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
};

const hasProgram = (folders, name) => folders.some((folder) => isProgram(path.join(folder, name)));

const linksOf = (instance) => path.join(instance.folder, "system-programs");

const placeOf = (folder) => ({ folder, takenOut: `${folder}-taken-out` });

const holds = (folder, name) => existsSync(folder) && readdirSync(folder).includes(name);

const setPresent = ({ folder, takenOut }, name, present) => {
  if (holds(folder, name) === present) return;
  const [from, to] = present ? [takenOut, folder] : [folder, takenOut];
  mkdirSync(to, { recursive: true });
  renameSync(path.join(from, name), path.join(to, name));
};

const linkSystemPrograms = (instance) => {
  const links = linksOf(instance);
  if (instance.path.includes(links)) return;
  const replaced = systemFoldersOf(instance);
  mkdirSync(links);
  for (const folder of replaced) {
    for (const name of readdirSync(folder)) {
      const file = path.join(folder, name);
      const link = path.join(links, name);
      if (isProgram(file) && !existsSync(link)) symlinkSync(file, link);
    }
  }
  const withLinks = instance.path.map((folder) => (replaced.includes(folder) ? links : folder));
  instance.path = [...new Set(withLinks)];
};

/**
 * Takes programs out of the system folders of the `PATH`. Call it in the part `prepare` of an ability that brings its
 * own program of that name. The order of the calls has no effect. When no system folder has one of the names, it
 * changes nothing, and the instance keeps the system folders.
 *
 * @param {import("../instance.mjs").Instance} instance
 * @param {ReadonlyArray<string>} names
 */
export const leaveOut = (instance, names) => {
  const found = names.filter((name) => hasProgram(systemFoldersOf(instance), name));
  if (found.length === 0) return;
  linkSystemPrograms(instance);
  for (const name of found) setPresent(placeOf(linksOf(instance)), name, false);
};

const makeHomeFolders = (home, folders = []) =>
  folders.map((folder) => {
    if (path.isAbsolute(folder) || folder.split("/").includes(".."))
      throw new Error(
        `The option \`path\` cannot have the folder ${JSON.stringify(folder)}. It takes a path below the home folder, with no \`..\`.`,
      );
    const made = path.join(home, folder);
    mkdirSync(made, { recursive: true });
    return made;
  });

export default ability({
  prepare: (instance, { programs, path: { first, last } = {} }) => {
    if (programs !== undefined) {
      linkSystemPrograms(instance);
      leaveOut(instance, programs.without);
    }
    instance.path = [
      ...makeHomeFolders(instance.home, first),
      ...instance.path,
      ...makeHomeFolders(instance.home, last),
    ];
  },
  verbs: ({ instance, options }) => ({
    program: async (name, present) => {
      const folders = options.programs === undefined ? [instance.bin] : [instance.bin, linksOf(instance)];
      const place = folders
        .map(placeOf)
        .find(({ folder, takenOut }) => holds(folder, name) || holds(takenOut, name));
      if (place !== undefined) return setPresent(place, name, present);
      if (hasProgram(systemFoldersOf(instance), name))
        throw new Error(
          `The program \`${name}\` is in the system folders. Give the test the option \`programs\`, for example \`programs: { without: [] }\`.`,
        );
      throw new Error(`The instance has no program \`${name}\`.`);
    },
    needsProgram: (name) => {
      if (!hasProgram(instance.path, name))
        throw new Error(
          `The Scenario needs the program \`${name}\`, and the machine does not have it in the \`PATH\` of the instance.`,
        );
    },
  }),
});
