/**
 * @typedef {object} OpenPage
 * @property {string} pathname
 * @property {{ isError: boolean, message: string } | null} failure The error that the page got.
 */

/**
 * @param {import("@playwright/test").Page} window
 * @returns {Promise<OpenPage>}
 */
export const readPage = (window) =>
  window.evaluate(() => {
    const { location, matches } = globalThis.__TSR_ROUTER__.state;
    const { status, error } = matches.at(-1);
    const failure = status === "error" ? { isError: error instanceof Error, message: error.message } : null;
    return { pathname: location.pathname, failure };
  });

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} path
 */
export const preloadPage = (window, path) =>
  window.evaluate(async (to) => {
    await globalThis.__TSR_ROUTER__.preloadRoute({ to });
  }, path);

/**
 * Does what "Try again" of the error screen does.
 *
 * @param {import("@playwright/test").Page} window
 */
export const loadPageAgain = (window) => window.evaluate(() => globalThis.__TSR_ROUTER__.invalidate());

/**
 * @param {import("@playwright/test").Page} window
 * @param {string} text
 */
export const waitForText = (window, text) => window.getByText(text).waitFor({ timeout: 10_000 });
