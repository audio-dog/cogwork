import { ability } from "../ability.mjs";

/**
 * @typedef {{ width: number, height: number }} WindowSize
 * @typedef {"light" | "dark"} ColorScheme
 */

// Most pictures of the prototypes have this size (UP-14).
const defaultSize = { width: 1440, height: 1000 };

const colorSchemes = ["light", "dark"];

const settings = new WeakMap();

const requireSize = (name, size) => {
  const isSize = [size?.width, size?.height].every((length) => Number.isInteger(length) && length > 0);
  if (!isSize)
    throw new Error(
      `${name} takes { width, height } with two whole numbers above 0. It got ${JSON.stringify(size)}.`,
    );
};

const requireColorScheme = (name, colorScheme) => {
  if (!colorSchemes.includes(colorScheme))
    throw new Error(`${name} takes "light" or "dark". It got ${JSON.stringify(colorScheme)}.`);
};

// Playwright sends the text of this function to the main process, so it can use nothing outside it.
// `themeSource` belongs to the app, so the fixture reads it and does not write it.
const replaceSystemColorScheme = ({ nativeTheme }, colorScheme) => {
  globalThis.cogworkColorScheme = colorScheme;
  Object.defineProperty(nativeTheme, "shouldUseDarkColors", {
    configurable: true,
    get: () => {
      const { themeSource } = nativeTheme;
      const shown = themeSource === "system" ? globalThis.cogworkColorScheme : themeSource;
      return shown === "dark";
    },
  });
};

const changeSystemColorScheme = ({ nativeTheme }, colorScheme) => {
  globalThis.cogworkColorScheme = colorScheme;
  nativeTheme.emit("updated");
};

// Playwright sends the text of this function to each page of the window, so it can use nothing outside it.
// `Emulation.setUserAgentOverride` does not do this: the window opens on `about:blank`, and the platform of
// that command is gone on the page of the app.
const showMacPlatform = () => {
  const userAgent = navigator.userAgent.replace(/\([^)]*\)/, "(Macintosh; Intel Mac OS X 10_15_7)");
  Object.defineProperties(Navigator.prototype, {
    platform: { configurable: true, get: () => "MacIntel" },
    userAgent: { configurable: true, get: () => userAgent },
  });
};

export default ability({
  prepare: (instance, { windowSize = defaultSize, colorScheme = "light" }) => {
    requireSize("The option `windowSize`", windowSize);
    requireColorScheme("The option `colorScheme`", colorScheme);
    settings.set(instance, { size: windowSize, colorScheme });
  },
  onStart: (app, { instance }) => app.evaluate(replaceSystemColorScheme, settings.get(instance).colorScheme),
  onWindow: async (window, { instance }) => {
    const { size, colorScheme } = settings.get(instance);
    await window.setViewportSize(size);
    await window.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    await window.addInitScript(showMacPlatform);
  },
  verbs: (context) => ({
    resizeWindow: async (size) => {
      const { window, instance } = context;
      requireSize("`resizeWindow`", size);
      await window.setViewportSize(size);
      // A window that a different window covers gets no animation frame, which Playwright waits for by default.
      await window.waitForFunction(
        ({ width, height }) => globalThis.innerWidth === width && globalThis.innerHeight === height,
        size,
        { polling: 20 },
      );
      settings.get(instance).size = size;
    },
    setColorScheme: async (colorScheme) => {
      const { app, window, instance } = context;
      requireColorScheme("`setColorScheme`", colorScheme);
      const instanceSettings = settings.get(instance);
      if (instanceSettings.colorScheme === colorScheme) return;
      await window.emulateMedia({ colorScheme });
      await app.evaluate(changeSystemColorScheme, colorScheme);
      instanceSettings.colorScheme = colorScheme;
    },
  }),
});
