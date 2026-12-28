import { once } from "node:events";
import { readFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";

/**
 * @param {import("@playwright/test").Page} window
 * @param {{ name: string, text: string }} file
 */
export const clickDownloadLink = (window, file) =>
  window.evaluate(({ name, text }) => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }, file);

/**
 * @param {string} dataFolder
 * @param {string} file
 */
export const readDownload = (dataFolder, file) =>
  readFile(path.join(path.dirname(dataFolder), "downloads", file), "utf8");

/** Each answer stays open after its first part, so a download stays in progress until the test ends it. */
export const startFileServer = async () => {
  const answers = new Map();
  const server = http.createServer((request, response) => {
    const name = path.basename(request.url ?? "");
    answers.set(name, response);
    response.writeHead(200, {
      "content-type": "text/markdown",
      "content-disposition": `attachment; filename="${name}"`,
    });
    response.write("# Slow");
  });
  await once(server.listen(0, "127.0.0.1"), "listening");
  const { port } = /** @type {import("node:net").AddressInfo} */ (server.address());
  return {
    /** @param {string} name */
    urlOf: (name) => `http://127.0.0.1:${port}/${name}`,
    /** @param {string} name */
    complete: (name) => answers.get(name).end(" notes"),
    /** @param {string} name */
    fail: (name) => answers.get(name).socket.resetAndDestroy(),
    close: async () => {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
};

/**
 * Ends when the download started.
 *
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {string} url
 */
export const startDownload = (app, url) =>
  app.evaluate(async ({ BrowserWindow }, address) => {
    const [{ webContents }] = BrowserWindow.getAllWindows();
    const started = Promise.withResolvers();
    webContents.session.once("will-download", (_event, item) => started.resolve(item));
    webContents.downloadURL(address);
    globalThis.probeDownload = await started.promise;
  }, url);

/** @param {import("@playwright/test").ElectronApplication} app */
export const cancelDownload = (app) => app.evaluate(() => globalThis.probeDownload.cancel());
