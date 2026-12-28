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
 * Each verb first waits until the file inputs that opened a dialog have their answer.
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

const fileInputs = new WeakMap();
const failures = new WeakMap();

// Playwright sends the text of this function to the main process, so it can use nothing outside it.
const answerDialogs = ({ dialog }) => {
  const answers = { open: [], save: [] };
  const opened = [];
  const take = (kind) => answers[kind].splice(0);

  dialog.showOpenDialog = async (...args) => {
    const { properties = [] } = args.at(-1);
    const multiple = properties.includes("multiSelections");
    const folders = properties.includes("openDirectory");
    opened.push({ kind: "open", multiple, folders });
    const isFolderDialog = folders && !properties.includes("openFile");
    const filePaths = isFolderDialog
      ? (globalThis.cogworkChosenFolders ?? [])
      : take("open").slice(0, multiple ? undefined : 1);
    return { canceled: filePaths.length === 0, filePaths };
  };

  dialog.showSaveDialog = async () => {
    opened.push({ kind: "save", multiple: false, folders: false });
    const [filePath = ""] = take("save");
    return { canceled: filePath === "", filePath };
  };

  globalThis.cogworkFileDialogs = { answers, opened };
};

const callWithInput = async (session, objectId, body) => {
  const { result } = await session.send("Runtime.callFunctionOn", {
    objectId,
    functionDeclaration: String(body),
    arguments: [{ objectId }],
    returnByValue: true,
  });
  return result.value;
};

const answerFileInput = async (app, session, backendNodeId) => {
  const { object } = await session.send("DOM.resolveNode", { backendNodeId });
  const properties = await callWithInput(session, object.objectId, (input) => [
    input.webkitdirectory ? "openDirectory" : "openFile",
    ...(input.multiple ? ["multiSelections"] : []),
  ]);
  const { filePaths } = await app.evaluate(
    ({ dialog }, asked) => dialog.showOpenDialog({ properties: asked }),
    properties,
  );
  if (filePaths.length > 0) {
    await session.send("DOM.setFileInputFiles", { backendNodeId, files: filePaths });
    return;
  }
  // Chromium sends no `cancel` for a dialog that the session intercepts.
  await callWithInput(session, object.objectId, (input) => {
    input.dispatchEvent(new Event("cancel", { bubbles: true }));
  });
};

const watchFileInputs = async (window, { app, instance }) => {
  // The event `filechooser` of Playwright comes some round trips after the dialog opens, and nothing tells when
  // the last one came. An event of this session always comes before the answer of a later command.
  const session = await app.context().newCDPSession(window);
  const watched = { window, session, answered: Promise.resolve() };
  session.on("Page.fileChooserOpened", ({ backendNodeId }) => {
    if (backendNodeId === undefined) return;
    watched.answered = watched.answered
      .then(() => answerFileInput(app, session, backendNodeId))
      .catch((error) => {
        if (!window.isClosed() && !failures.has(instance)) failures.set(instance, error);
      });
  });
  await session.send("Page.enable");
  await session.send("Page.setInterceptFileChooserDialog", { enabled: true });
  fileInputs.set(instance, [...(fileInputs.get(instance) ?? []), watched]);
};

/** @param {import("../instance.mjs").Instance} instance */
export const fileInputsAnswered = (instance) =>
  Promise.all(
    (fileInputs.get(instance) ?? [])
      .filter(({ window }) => !window.isClosed())
      .map(async (watched) => {
        await watched.session.send("Runtime.evaluate", { expression: "0" });
        await watched.answered;
      }),
  );

const setAnswer = async ({ app, instance }, kind, paths) => {
  await fileInputsAnswered(instance);
  await app.evaluate(
    (_electron, answer) => {
      globalThis.cogworkFileDialogs.answers[answer.kind] = answer.paths;
    },
    { kind, paths },
  );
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
  onWindow: watchFileInputs,
  verbs: (context) => ({
    chooseFiles: async (paths) => {
      if (paths?.length === 0) throw new Error("`chooseFiles` needs one path or more, or `null`.");
      await Promise.all((paths ?? []).map(requireFile));
      await setAnswer(context, "open", paths ?? []);
    },
    chooseSavePath: async (file) => {
      if (file !== null) requireAbsolute(file);
      await setAnswer(context, "save", file === null ? [] : [file]);
    },
    fileDialogs: async () => {
      const { app, instance } = context;
      await fileInputsAnswered(instance);
      return app.evaluate(() => globalThis.cogworkFileDialogs.opened);
    },
  }),
  stop: ({ instance }) => {
    if (failures.has(instance)) throw failures.get(instance);
  },
});
