/** @type {ReadonlyArray<{ options: import("./start-cogwork.mjs").CogworkOptions, message: string }>} */
export const refusedStarts = [
  {
    options: { windowSize: { width: 0, height: 1000 } },
    message:
      'The option `windowSize` takes { width, height } with two whole numbers above 0. It got {"width":0,"height":1000}.',
  },
  {
    options: { colorScheme: "blue" },
    message: 'The option `colorScheme` takes "light" or "dark". It got "blue".',
  },
];

/** @param {import("@playwright/test").Page} window */
export const readSettings = (window) =>
  window.evaluate(() => ({
    width: globalThis.innerWidth,
    height: globalThis.innerHeight,
    isDark: globalThis.matchMedia("(prefers-color-scheme: dark)").matches,
    hasReducedMotion: globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches,
    language: navigator.language,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    platform: navigator.platform,
    isMacUserAgent: navigator.userAgent.includes("(Macintosh; Intel Mac OS X "),
  }));

/** @param {import("@playwright/test").ElectronApplication} app */
export const readLaunch = (app) =>
  app.evaluate(() => ({
    arguments: process.argv.join(" "),
    languages: [process.env.LANG, process.env.LC_ALL],
  }));

/** @param {import("@playwright/test").ElectronApplication} app */
export const usesDarkColors = (app) => app.evaluate(({ nativeTheme }) => nativeTheme.shouldUseDarkColors);

/**
 * @param {import("@playwright/test").ElectronApplication} app
 * @param {"system" | "light" | "dark"} themeSource
 */
export const setThemeSource = (app, themeSource) =>
  app.evaluate(({ nativeTheme }, source) => {
    nativeTheme.themeSource = source;
  }, themeSource);

/**
 * Records `shouldUseDarkColors` at each event `updated` of `nativeTheme`.
 *
 * @param {import("@playwright/test").ElectronApplication} app
 */
export const recordThemeUpdates = async (app) => {
  await app.evaluate(({ nativeTheme }) => {
    globalThis.themeUpdates = [];
    nativeTheme.on("updated", () => globalThis.themeUpdates.push(nativeTheme.shouldUseDarkColors));
  });
  /** @returns {Promise<ReadonlyArray<boolean>>} */
  return () => app.evaluate(() => globalThis.themeUpdates);
};
