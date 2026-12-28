import { stat } from "node:fs/promises";
import path from "node:path";

import { ability } from "../ability.mjs";

/**
 * @typedef {object} FileDialog
 * @property {"open" | "save"} kind
 * @property {boolean} multiple The dialog permits more than one file.
 * @property {boolean} folders The dialog permits a folder.
 */

/**
 * Call `chooseFiles` or `chooseSavePath` before the act that opens the dialog. An answer is for one dialog, a
 * second call before a dialog opens replaces it, and it goes at the end of the app. A dialog with no answer is
 * cancelled. A folder dialog takes the answer of `chooseFolder`.
 *
 * A file input of the window gets its answer a moment after the click. Wait for what the window then shows, or
 * for the entry of `fileDialogs`, before the next call.
 *
 * @typedef {object} FileDialogVerbs
 * @property {(paths: ReadonlyArray<string> | null) => Promise<void>} chooseFiles Answers the next file dialog of
 *   the main process or of a file input of the window with these absolute paths of files. A dialog for one file
 *   gets the first path. `null` cancels the dialog.
 * @property {(path: string | null) => Promise<void>} chooseSavePath Answers the next save dialog with this
 *   absolute path. `null` cancels the dialog.
 * @property {() => Promise<ReadonlyArray<FileDialog>>} fileDialogs Gives the dialogs that opened from the last
 *   start of the app, in their order. A cancelled dialog is in the list also.
 */

const failures = new WeakMap();

// Playwright sends the text of this function to the main process, so it can use nothing outside it.
const answerDialogs = ({ dialog }) => {
  const answers = { open: [], save: [] };
  const opened = [];
  const take = (kind) => answers[kind].splice(0);

  const open = ({ multiple, folders, files }) => {
    opened.push({ kind: "open", multiple, folders });
    if (!files) return globalThis.cogworkChosenFolders ?? [];
    return take("open").slice(0, multiple ? undefined : 1);
  };

  dialog.showOpenDialog = async (...args) => {
    const { properties = [] } = args.at(-1);
    const folders = properties.includes("openDirectory");
    const filePaths = open({
      multiple: properties.includes("multiSelections"),
      folders,
      files: !folders || properties.includes("openFile"),
    });
    return { canceled: filePaths.length === 0, filePaths };
  };

  dialog.showSaveDialog = async () => {
    opened.push({ kind: "save", multiple: false, folders: false });
    const [filePath = ""] = take("save");
    return { canceled: filePath === "", filePath };
  };

  globalThis.cogworkFileDialogs = { answers, opened, open };
};

const setAnswer = (app, kind, paths) =>
  app.evaluate(
    (_electron, answer) => {
      globalThis.cogworkFileDialogs.answers[answer.kind] = answer.paths;
    },
    { kind, paths },
  );

const answerFileInput = async (app, chooser) => {
  const input = chooser.element();
  const { multiple, folders } = await input.evaluate((element) => ({
    multiple: element.multiple,
    folders: element.webkitdirectory,
  }));
  const paths = await app.evaluate((_electron, asked) => globalThis.cogworkFileDialogs.open(asked), {
    multiple,
    folders,
    files: !folders,
  });
  if (paths.length > 0) return chooser.setFiles(paths);
  // Playwright keeps the dialog of Chromium closed, and then Chromium sends no `cancel`.
  await input.evaluate((element) => element.dispatchEvent(new Event("cancel", { bubbles: true })));
};

const requireAbsolute = (file) => {
  if (!path.isAbsolute(file)) throw new Error(`The path ${file} is not absolute.`);
};

const requireFile = async (file) => {
  requireAbsolute(file);
  const found = await stat(file).catch(() => undefined);
  if (!found?.isFile()) throw new Error(`There is no file ${file}.`);
};

export default ability({
  onStart: (app) => app.evaluate(answerDialogs),
  onWindow: (window, { app, instance }) => {
    window.on("filechooser", (chooser) =>
      answerFileInput(app, chooser).catch((error) => {
        if (!window.isClosed() && !failures.has(instance)) failures.set(instance, error);
      }),
    );
  },
  verbs: (context) => ({
    chooseFiles: async (paths) => {
      if (paths?.length === 0) throw new Error("`chooseFiles` needs one path or more, or `null`.");
      await Promise.all((paths ?? []).map(requireFile));
      await setAnswer(context.app, "open", paths ?? []);
    },
    chooseSavePath: async (file) => {
      if (file !== null) requireAbsolute(file);
      await setAnswer(context.app, "save", file === null ? [] : [file]);
    },
    fileDialogs: async () => context.app.evaluate(() => globalThis.cogworkFileDialogs.opened),
  }),
  stop: ({ instance }) => {
    if (failures.has(instance)) throw failures.get(instance);
  },
});
