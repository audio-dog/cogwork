import { existsSync } from "node:fs";
import { rm, writeFile } from "node:fs/promises";
import path from "node:path";

import { ability } from "../ability.mjs";
import { makeProgram } from "../system-calls.mjs";
import { leaveOut } from "./programs.mjs";

/**
 * @typedef {object} EditorCall
 * @property {"editor"} kind A start of a program of `cogwork.editor`. A start that only asks for the version is an
 *   entry too, with the arguments `["--version"]`: leave it out when you count the files that opened.
 * @property {string} program The command of the editor.
 * @property {ReadonlyArray<string>} args
 * @property {string} cwd
 */

/**
 * An instance starts with no editor: no folder of its `PATH` has a command of `editorCommands`, and the variable
 * `COGWORK_SKIP_INSTALLED_EDITORS` is "1", so that the app does not look for the editors of the person in the folders
 * of applications.
 *
 * The programs `open`, `xdg-open` and `xdg-mime` are in the `PATH` from the start. They open nothing, and a start of
 * one is a `ProgramCall` of `cogwork.systemCalls()`.
 *
 * @typedef {object} EditorsVerbs
 * @property {(editor: { command: string, fails?: boolean }) => Promise<void>} editor Puts an editor into the `PATH` of
 *   the instance, and ends when it is there. `command` is the name of its program, for example `code` or `zed`. Each
 *   start of it is an `EditorCall` of `cogwork.systemCalls()`, and it ends at once with the exit code 0. It prints
 *   nothing, except that `zed --version` and `zeditor --version` print "Zed 1.0.0".
 *   - With `fails: true` the system cannot start the program: a start gives the error ENOENT and no entry. The call
 *     rejects when a different folder of the `PATH` has a program with the name, such as `open` on macOS: give the
 *     name to the option `programs.without`.
 *   - A second call with the same command replaces the program.
 *   - `cogwork.program(command, false)` takes the program out.
 *   - It works the same in a live run.
 */

export const editorCommands = [
  "cursor",
  "trae",
  "kiro",
  "code",
  "code-insiders",
  "codium",
  "zed",
  "zeditor",
  "antigravity-ide",
  "agy-ide",
  "idea",
  "aqua",
  "clion",
  "datagrip",
  "dataspell",
  "goland",
  "phpstorm",
  "pycharm",
  "rider",
  "rubymine",
  "rustrover",
  "webstorm",
  "devin-desktop",
];

const outputsFile = path.join(import.meta.dirname, "../editor-outputs.mjs");

const workOf = { zed: outputsFile, zeditor: outputsFile, "xdg-mime": outputsFile };

const requireName = (command) => {
  if (path.basename(command) !== command)
    throw new Error(
      `\`command\` is the name of a program, and not a path. It got ${JSON.stringify(command)}.`,
    );
};

// After a start that fails with ENOENT, the system tries the next folder of the `PATH`.
const requireOnlyInBin = ({ bin, path: folders }, command) => {
  if (folders.some((folder) => folder !== bin && existsSync(path.join(folder, command))))
    throw new Error(
      `A different folder of the \`PATH\` has \`${command}\`, and a start finds that one. Give the test the option \`programs: { without: ["${command}"] }\`.`,
    );
};

export default ability({
  prepare: async (instance) => {
    leaveOut(instance, editorCommands);
    instance.env = { ...instance.env, COGWORK_SKIP_INSTALLED_EDITORS: "1" };
    await Promise.all(
      ["open", "xdg-open", "xdg-mime"].map((name) => makeProgram(instance, { name, work: workOf[name] })),
    );
  },
  verbs: ({ instance }) => ({
    editor: async ({ command, fails = false }) => {
      requireName(command);
      if (fails) requireOnlyInBin(instance, command);
      const file = path.join(instance.bin, command);
      await rm(file, { force: true });
      if (!fails) return makeProgram(instance, { name: command, kind: "editor", work: workOf[command] });
      await writeFile(file, "#!/nonexistent/interpreter\n", { mode: 0o755 });
    },
  }),
});
