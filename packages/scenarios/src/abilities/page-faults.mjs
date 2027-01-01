import { ability } from "../ability.mjs";

/**
 * One time is one load of a page by the router: the open of a page, or the load that "Try again" starts. A
 * preload is no time, and a redirect counts only for the page that it opens. The page that fails is the last
 * route of the address, not a layout route above it.
 *
 * @typedef {object} PageFaultVerbs
 * @property {(fault?: { message?: string, times?: number }) => Promise<void>} failPage Makes the next page that
 *   the window opens throw an `Error` with this message, `times` times (1 when absent). With no `message`, the
 *   error has no message. After the last time, a page opens as usual. A second call replaces the first, and a
 *   reload of the window ends it.
 * @property {(path: string) => Promise<void>} openAddress Opens this path of the router, for example `/`, and
 *   ends when the router completed the navigation. The path that is open loads its page again. A path that is no
 *   page does not reject: the window shows what the app shows for it.
 */

// The first load of a new window can start after the window loaded. It would take a time of `failPage`.
const firstPageLoaded = (window) =>
  window.waitForFunction(() => globalThis.__TSR_ROUTER__?.state.resolvedLocation !== undefined);

// Playwright sends the text of this function to the window, so it can use nothing outside it.
const setPageFault = (fault) => {
  const isInstalled = globalThis.cogworkPageFault !== undefined;
  globalThis.cogworkPageFault = fault;
  if (isInstalled) return;

  const routes = Object.values(globalThis.__TSR_ROUTER__.routesById).filter(({ isRoot }) => !isRoot);
  for (const { options } of routes) {
    const { beforeLoad } = options;
    options.beforeLoad = async (load) => {
      const context = await beforeLoad?.(load);
      const isPage = load.matches.at(-1).routeId === load.routeId;
      const { cogworkPageFault } = globalThis;
      const isFaulty = isPage && !load.preload && cogworkPageFault.times > 0;
      if (!isFaulty) return context;
      cogworkPageFault.times -= 1;
      throw new Error(cogworkPageFault.message);
    };
  }
};

export default ability({
  verbs: (context) => ({
    failPage: async ({ message, times = 1 } = {}) => {
      const { window } = context;
      await firstPageLoaded(window);
      await window.evaluate(setPageFault, { message, times });
    },
    openAddress: async (path) => {
      const { window } = context;
      await firstPageLoaded(window);
      await window.evaluate((to) => globalThis.__TSR_ROUTER__.navigate({ to }), path);
    },
  }),
});
