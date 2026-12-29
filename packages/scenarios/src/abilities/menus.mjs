import { Effect, Schedule } from "effect";

import { ability } from "../ability.mjs";
import { readAgainWhenLost } from "../read-again.mjs";

/**
 * The menu bar of the app, its right-click menu, and the state of its window. The menus are the ones of the machine,
 * so name only an item that the menu has on macOS and on Linux. To check the key of an item, read it in the tree and
 * do not press it. Each verb rejects while the app does not run.
 *
 * @typedef {object} MenuVerbs
 * @property {() => Promise<ReadonlyArray<MenuEntry>>} menu Gives the top menus of the menu bar, each one as an item.
 * @property {() => Promise<ReadonlyArray<MenuEntry> | undefined>} contextMenu Gives the items of the last right-click
 *   menu, also after it closed, and `undefined` when none opened in this start of the app. The menu does not show on
 *   the screen. It closes at a click on one of its items, at `closePopup`, and when the next one opens.
 * @property {(path: ReadonlyArray<string>) => Promise<void>} clickMenuItem Does what a click on an item does:
 *   `clickMenuItem(["View", "Zoom In"])`. The path has the labels from the top of a menu to the item. The open
 *   right-click menu comes first, and then the menu bar. The call waits 5 seconds at most for an enabled item at the
 *   path, and then rejects with the path and the reason.
 *   - An item with the role of a cut, a copy or a paste does `cogwork.cut()`, `cogwork.copy()` or `cogwork.paste()`
 *     at the focus.
 *   - On macOS it rejects for a role that only the system does, such as `hide`, `zoom`, `front`, `about` or `quit`.
 * @property {() => Promise<number>} zoom Gives the zoom factor of the page: 1 is 100 percent. One "Zoom In" of
 *   Electron makes it about 1.095.
 * @property {() => Promise<WindowState>} windowState Full screen, minimize and the developer tools take some time, so
 *   poll the value after a click.
 */

/**
 * @typedef {object} MenuEntry
 * @property {string} label
 * @property {string | undefined} key The key in the form of Electron, also the default key of a role:
 *   `CommandOrControl+Plus`.
 * @property {string | undefined} role The role of Electron in small letters: `zoomin`, `pasteandmatchstyle`.
 * @property {boolean} enabled
 * @property {ReadonlyArray<MenuEntry>} items The items of the submenu, or an empty list. No list has a separator or
 *   an item that does not show.
 */

/**
 * @typedef {object} WindowState
 * @property {number} width The width of the window, and not of the page, which `resizeWindow` sets.
 * @property {number} height
 * @property {boolean} devToolsOpen
 * @property {boolean} fullScreen
 * @property {boolean} minimized
 */

const clickDeadline = "5 seconds";

// Playwright sends the text of this function to the main process, so it can use nothing outside it.
const replaceMenus = ({ Menu }) => {
  const clipboardVerbs = { cut: "cut", copy: "copy", paste: "paste", pasteandmatchstyle: "paste" };
  // On macOS the system does these roles, and `click` of the item does nothing.
  const actsOfRoles = {
    minimize: (window) => window.minimize(),
    togglefullscreen: (window) => window.setFullScreen(!window.isFullScreen()),
    close: (window) => window.close(),
    undo: ({ webContents }) => webContents.undo(),
    redo: ({ webContents }) => webContents.redo(),
    selectall: ({ webContents }) => webContents.selectAll(),
    delete: ({ webContents }) => webContents.delete(),
  };
  // `nonNativeMacOSRole` in `menu-item-roles.ts` of Electron: the roles whose `click` works on macOS.
  const rolesOfElectronOnMac = [
    "reload",
    "forcereload",
    "toggledevtools",
    "resetzoom",
    "zoomin",
    "zoomout",
    "togglespellchecker",
  ];
  const rightClick = { last: undefined, open: undefined };

  const close = (opening) => {
    if (opening === undefined || rightClick.open !== opening) return;
    rightClick.open = undefined;
    opening.callback?.();
  };

  Menu.prototype.popup = function ({ callback } = {}) {
    close(rightClick.open);
    rightClick.last = this;
    rightClick.open = { menu: this, callback };
  };
  Menu.prototype.closePopup = function () {
    if (rightClick.open?.menu === this) close(rightClick.open);
  };

  const shownItems = (menu) =>
    (menu?.items ?? []).filter(({ type, visible }) => visible && type !== "separator");

  const treeOf = (menu) =>
    shownItems(menu).map(({ label, accelerator, role, enabled, submenu }) => ({
      label,
      key: accelerator ?? undefined,
      role: role ?? undefined,
      enabled,
      items: treeOf(submenu),
    }));

  const find = (menu, path) =>
    path.reduce(
      ({ submenu, isEnabled }, label) => {
        const item = shownItems(submenu).find((shown) => shown.label === label);
        return { item, submenu: item?.submenu, isEnabled: isEnabled && item?.enabled };
      },
      { submenu: menu, isEnabled: true },
    );

  const requireAct = ({ role }) => {
    const hasAct =
      !role || role in clipboardVerbs || role in actsOfRoles || rolesOfElectronOnMac.includes(role);
    if (process.platform === "darwin" && !hasAct)
      throw new Error(`On macOS only the system does the role \`${role}\`, so \`clickMenuItem\` cannot.`);
  };

  const act = (item, window) => {
    const actOfRole = actsOfRoles[item.role];
    if (actOfRole !== undefined) return actOfRole(window);
    item.click({}, window, window.webContents);
  };

  const look = (path) => {
    const { open } = rightClick;
    const inOpenMenu = find(open?.menu, path);
    const isInOpenMenu = inOpenMenu.item !== undefined;
    const { item, isEnabled } = isInOpenMenu ? inOpenMenu : find(Menu.getApplicationMenu(), path);
    if (item === undefined)
      return { reason: "The menu bar does not have this path, and no open right-click menu has it." };
    if (!isEnabled) return { reason: "The item is not enabled." };
    return { item, open, isInOpenMenu };
  };

  globalThis.cogworkMenus = {
    menuBar: () => treeOf(Menu.getApplicationMenu()),
    contextMenu: () => rightClick.last && treeOf(rightClick.last),
    closeOpenMenu: () => close(rightClick.open),
    reasonAgainst: (path) => look(path).reason,
    click: (window, path) => {
      const { reason, item, open, isInOpenMenu } = look(path);
      if (reason !== undefined) return { reason };
      requireAct(item);

      const verb = clipboardVerbs[item.role];
      if (verb !== undefined) return { verb, isInOpenMenu };
      // Electron calls the callback after the click: an app takes a callback with no click before it as a cancel.
      act(item, window);
      if (isInOpenMenu) close(open);
      return {};
    },
  };
};

const readWindowState = (window) => {
  const { width, height } = window.getBounds();
  return {
    width,
    height,
    devToolsOpen: window.webContents.isDevToolsOpened(),
    fullScreen: window.isFullScreen(),
    minimized: window.isMinimized(),
  };
};

const browserWindowOf = ({ app, window }) => app.browserWindow(window);

const failWith = (path, reason) =>
  Effect.fail(
    new Error(`\`clickMenuItem\` waited ${clickDeadline} for the item ${JSON.stringify(path)}. ${reason}`),
  );

const waitForItem = (browserWindow, path) =>
  Effect.promise(() =>
    readAgainWhenLost(() =>
      browserWindow.evaluate((_window, labels) => globalThis.cogworkMenus.reasonAgainst(labels), path),
    ),
  ).pipe(Effect.flatMap((reason) => (reason === undefined ? Effect.void : failWith(path, reason))));

// A click can do its act and lose its answer, so only the look before it can run again.
const clickOrFindVerb = (browserWindow, path) =>
  waitForItem(browserWindow, path).pipe(
    Effect.andThen(
      Effect.promise(() =>
        browserWindow.evaluate((window, labels) => globalThis.cogworkMenus.click(window, labels), path),
      ),
    ),
    Effect.flatMap(({ reason, ...clicked }) =>
      reason === undefined ? Effect.succeed(clicked) : failWith(path, reason),
    ),
    Effect.retry(Schedule.spaced("20 millis").pipe(Schedule.upTo({ duration: clickDeadline }))),
    Effect.runPromise,
  );

export default ability({
  onStart: (app) => app.evaluate(replaceMenus),
  verbs: (context) => ({
    menu: async () => readAgainWhenLost(() => context.app.evaluate(() => globalThis.cogworkMenus.menuBar())),
    contextMenu: async () =>
      readAgainWhenLost(() => context.app.evaluate(() => globalThis.cogworkMenus.contextMenu())),
    clickMenuItem: async (path) => {
      const { verb, isInOpenMenu } = await clickOrFindVerb(await browserWindowOf(context), path);
      if (verb === undefined) return;
      await context.cogwork[verb]();
      if (isInOpenMenu) await context.app.evaluate(() => globalThis.cogworkMenus.closeOpenMenu());
    },
    zoom: async () => {
      const browserWindow = await browserWindowOf(context);
      return readAgainWhenLost(() =>
        browserWindow.evaluate(({ webContents }) => webContents.getZoomFactor()),
      );
    },
    windowState: async () => {
      const browserWindow = await browserWindowOf(context);
      return readAgainWhenLost(() => browserWindow.evaluate(readWindowState));
    },
  }),
});
