/** @param {import("@playwright/test").ElectronApplication} app */
export const recordLinkEvents = async (app) => {
  const events = await app.evaluateHandle((electron) => {
    const recorded = [];
    electron.app.on("open-url", (_event, url) => recorded.push({ name: "open-url", links: [url] }));
    electron.app.on("second-instance", (_event, commandLine) =>
      recorded.push({ name: "second-instance", links: commandLine.slice(1) }),
    );
    return recorded;
  });
  return () => events.jsonValue();
};

/** @param {import("@playwright/test").ElectronApplication} app */
export const windowShows = (app) =>
  app.evaluate((electron) => electron.BrowserWindow.getAllWindows().some((window) => window.isVisible()));

/** @param {import("@playwright/test").ElectronApplication} app */
export const hideWindow = (app) =>
  app.evaluate((electron) => electron.BrowserWindow.getAllWindows().forEach((window) => window.hide()));
