/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {ReadonlyArray<{ label?: string, role?: string, visible?: boolean, enabled?: boolean }>} items
 */
export const openMenu = (app, items) =>
  app.evaluate(({ Menu }, given) => {
    const events = (globalThis.probeMenuEvents ??= []);
    const menu = Menu.buildFromTemplate(
      given.map((item) => ({ ...item, click: ({ label }) => events.push(`click ${label}`) })),
    );
    menu.on("menu-will-show", () => events.push("shown on the screen"));
    menu.popup({ callback: () => events.push("closed") });
  }, items);

/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @returns {Promise<ReadonlyArray<string>>}
 */
export const readMenuEvents = (app) => app.evaluate(() => globalThis.probeMenuEvents);

/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {{ width: number, height: number }} size
 */
export const setWindowSize = (app, size) =>
  app.evaluate(
    ({ BrowserWindow }, { width, height }) => BrowserWindow.getAllWindows()[0].setSize(width, height),
    size,
  );

export const isMac = process.platform === "darwin";

const viewItem = (label, key, role) => ({ label, key, role, enabled: true, items: [] });

/** The menu "View" that Electron gives an app with no menu bar of its own. */
export const viewMenu = {
  label: "View",
  key: undefined,
  role: "viewmenu",
  enabled: true,
  items: [
    viewItem("Reload", "CmdOrCtrl+R", "reload"),
    viewItem("Force Reload", "Shift+CmdOrCtrl+R", "forcereload"),
    viewItem("Toggle Developer Tools", isMac ? "Alt+Command+I" : "Ctrl+Shift+I", "toggledevtools"),
    viewItem("Actual Size", "CommandOrControl+0", "resetzoom"),
    viewItem("Zoom In", "CommandOrControl+Plus", "zoomin"),
    viewItem("Zoom Out", "CommandOrControl+-", "zoomout"),
    viewItem("Toggle Full Screen", isMac ? "Control+Command+F" : "F11", "togglefullscreen"),
  ],
};
