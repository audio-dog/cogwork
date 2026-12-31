import { ability } from "../ability.mjs";

/**
 * @typedef {object} OpenLinkVerbs
 * @property {(url: string) => Promise<void>} openLink Gives a `cogwork://` link to the main process as
 *   the operating system does when a different app opens it: with the event `open-url` on macOS, and in
 *   the command line of the event `second-instance` on each other platform. The link does not go through
 *   the registration of the operating system. The Promise ends when each listener of the event returned.
 *   It rejects for a different address, and while the app does not run.
 */

const emitLink = (app, url) =>
  app.evaluate((electron, link) => {
    const event = { preventDefault: () => {} };
    if (process.platform === "darwin") {
      electron.app.emit("open-url", event, link);
      return;
    }
    electron.app.emit("second-instance", event, [process.execPath, link], process.cwd());
  }, url);

export default ability({
  verbs: (context) => ({
    openLink: async (url) => {
      if (!url.startsWith("cogwork://")) throw new Error(`\`${url}\` is not a \`cogwork://\` link.`);
      await emitLink(context.app, url);
    },
  }),
});
