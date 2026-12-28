import { ability } from "../ability.mjs";

/**
 * @typedef {object} ChooseFolderVerbs
 * @property {(folder: string) => Promise<void>} chooseFolder Playwright cannot operate a native dialog.
 */

const chosenFolders = new WeakMap();

const answerDialog = (app, folder) =>
  app.evaluate(({ dialog }, chosen) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths: [chosen] });
  }, folder);

export default ability({
  onStart: async (app, { instance }) => {
    if (chosenFolders.has(instance)) await answerDialog(app, chosenFolders.get(instance));
  },
  verbs: (context) => ({
    chooseFolder: async (folder) => {
      await answerDialog(context.app, folder);
      chosenFolders.set(context.instance, folder);
    },
  }),
});
