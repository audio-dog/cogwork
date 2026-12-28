/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {import("@playwright/test").Page} window
 */
export const readFocus = async (app, window) => ({
  pageHasFocus: await window.evaluate(() => document.hasFocus()),
  ...(await app.evaluate(({ BrowserWindow }) => {
    const [browserWindow] = BrowserWindow.getAllWindows();
    const focused = BrowserWindow.getFocusedWindow();
    return {
      windowIsFocused: browserWindow.isFocused(),
      focusedWindow: focused && (focused === browserWindow ? "the window" : "a different window"),
    };
  })),
});

/** @param {import("@playwright/test").Page} window */
export const readVisibility = (window) => window.evaluate(() => document.visibilityState);

/** @param {import("@playwright/test").Page} window */
export const readFirstFocus = (window) => window.evaluate(() => globalThis.firstFocus);

/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {import("@playwright/test").Page} window
 */
export const recordFocusEvents = async (app, window) => {
  await window.evaluate(() => {
    globalThis.focusEvents = [];
    for (const name of ["focus", "blur"])
      globalThis.addEventListener(name, () => globalThis.focusEvents.push([name, document.hasFocus()]));
  });
  await app.evaluate(({ app: electronApp, BrowserWindow }) => {
    const [browserWindow] = BrowserWindow.getAllWindows();
    const events = { window: [], app: [] };
    globalThis.focusEvents = events;
    for (const name of ["focus", "blur"]) {
      browserWindow.on(name, () => events.window.push([name, browserWindow.isFocused()]));
      electronApp.on(`browser-window-${name}`, (_event, changed) =>
        events.app.push([name, changed.isFocused()]),
      );
    }
  });
  return async () => ({
    page: await window.evaluate(() => globalThis.focusEvents),
    ...(await app.evaluate(() => globalThis.focusEvents)),
  });
};

/** @param {import("@playwright/test").ElectronApplication} app */
export const countRealCalls = async (app) => {
  await app.evaluate(({ BrowserWindow }) => {
    const [browserWindow] = BrowserWindow.getAllWindows();
    globalThis.realCalls = { focus: 0, blur: 0, show: 0, showInactive: 0, hide: 0 };
    for (const name of Object.keys(globalThis.realCalls))
      browserWindow[name] = () => {
        globalThis.realCalls[name] += 1;
      };
  });
  return () => app.evaluate(() => globalThis.realCalls);
};

/**
 * Sends the events that Electron and Chromium send when the focus of the machine changes: Chromium also sends `blur`
 * to the window when a frame in the page takes the focus.
 *
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {import("@playwright/test").Page} window
 */
export const changeRealFocus = async (app, window) => {
  await app.evaluate(({ BrowserWindow }) => {
    const [browserWindow] = BrowserWindow.getAllWindows();
    browserWindow.emit("blur", {});
    browserWindow.emit("focus", {});
  });
  await window.evaluate(() => {
    const frame = document.createElement("iframe");
    document.body.append(frame);
    frame.contentWindow.focus();
    frame.remove();
  });
};
