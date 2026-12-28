import { ability } from "../ability.mjs";

/**
 * @typedef {object} ChooseFolderVerbs
 * @property {(folder: string) => Promise<void>} chooseFolder Answers each later folder dialog with this folder,
 *   until the next call, also after a new start of the app. Before the first call, a folder dialog is cancelled.
 */

const chosenFolders = new WeakMap();

// `file-dialogs.mjs` replaces the dialogs of Electron, and it reads this answer for a folder dialog.
const answerFolderDialogs = (app, folder) =>
  app.evaluate((_electron, chosen) => {
    globalThis.cogworkChosenFolders = [chosen];
  }, folder);

export default ability({
  onStart: async (app, { instance }) => {
    if (chosenFolders.has(instance)) await answerFolderDialogs(app, chosenFolders.get(instance));
  },
  verbs: (context) => ({
    chooseFolder: async (folder) => {
      await answerFolderDialogs(context.app, folder);
      chosenFolders.set(context.instance, folder);
    },
  }),
});
