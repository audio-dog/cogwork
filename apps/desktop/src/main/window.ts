import { Clock, Config, Effect, Option, Path } from "effect";
import {
  app,
  BrowserWindow,
  type BrowserWindowConstructorOptions,
  type Event,
  type HandlerDetails,
  shell,
} from "electron";
import windowStateKeeper from "electron-window-state";

import icon from "../../resources/icon.png?asset";
import { mainLogger } from "./logger";
import { type WindowPreferencesStoreService, WindowPreferencesStore } from "./window-preferences";

export interface MainWindowDeps {
  readonly shouldQuit: () => boolean;
  readonly requestQuit: () => void;
  readonly openWindows: () => readonly BrowserWindow[];
}

interface MainWindowResources {
  readonly rendererUrl: string | undefined;
  readonly rendererFile: string;
  readonly preload: string;
  readonly clock: Clock.Clock;
  readonly preferences: WindowPreferencesStoreService;
}

const loadRenderer = (window: BrowserWindow, resources: MainWindowResources): void => {
  if (!app.isPackaged && resources.rendererUrl) {
    void window.loadURL(resources.rendererUrl);
  } else {
    void window.loadFile(resources.rendererFile);
  }
};

// A GPU/network-service crash disposes the render frame and leaves a white screen that a manual
// refresh can't recover, because the render process is gone. Reload it ourselves — but cap retries
// so a renderer that crashes on every load can't spin in a reload loop.
const maxReloadsPerWindow = 3;
const reloadCooldownMs = 30_000;

const installCrashRecovery = (window: BrowserWindow, resources: MainWindowResources): void => {
  const reloads = { count: 0, firstAt: 0 };

  const reload = (why: string): void => {
    const now = resources.clock.currentTimeMillisUnsafe();
    if (now - reloads.firstAt > reloadCooldownMs) {
      reloads.count = 0;
      reloads.firstAt = now;
    }
    if (reloads.count >= maxReloadsPerWindow) {
      mainLogger.error(
        `Renderer keeps failing (${why}); stopped auto-reloading after ${reloads.count} tries`,
      );
      return;
    }
    reloads.count += 1;
    mainLogger.warn(`Recovering renderer (${why}); reload ${reloads.count}/${maxReloadsPerWindow}`);
    loadRenderer(window, resources);
  };

  window.webContents.on("render-process-gone", (_event, details) => {
    mainLogger.error(`Render process gone: ${details.reason} (exitCode ${details.exitCode})`);
    if (details.reason !== "clean-exit") reload(`render-process-gone: ${details.reason}`);
  });

  window.webContents.on("unresponsive", () => reload("unresponsive"));
};

const hiddenTitleBar = {
  titleBarStyle: "hidden",
  titleBarOverlay: { color: "#00000000", symbolColor: "#9ca3af", height: 44 },
} as const;

const platformWindowOptions = new Map<NodeJS.Platform, BrowserWindowConstructorOptions>([
  ["darwin", { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 16, y: 14 } }],
  ["linux", { ...hiddenTitleBar, icon }],
]);

const openWebLinkOutsideApp = ({ url }: HandlerDetails) => {
  // Only hand real web links to the OS — never a file:// or custom-scheme url that shell.openExternal
  // would launch as a local handler.
  const protocol = URL.parse(url)?.protocol;
  if (protocol === "https:" || protocol === "http:") void shell.openExternal(url);
  return { action: "deny" } as const;
};

const createMainWindow = (deps: MainWindowDeps, resources: MainWindowResources): BrowserWindow => {
  const windowState = windowStateKeeper({ defaultWidth: 1100, defaultHeight: 760 });

  const window = new BrowserWindow({
    x: windowState.x,
    y: windowState.y,
    width: windowState.width,
    height: windowState.height,
    show: false,
    autoHideMenuBar: true,
    ...(platformWindowOptions.get(process.platform) ?? hiddenTitleBar),
    webPreferences: {
      preload: resources.preload,
      sandbox: false,
    },
  });

  windowState.manage(window);
  installCrashRecovery(window, resources);

  window.on("ready-to-show", () => window.show());

  window.webContents.setWindowOpenHandler(openWebLinkOutsideApp);

  const hideOrQuitOnClose = (event: Event) => {
    if (deps.shouldQuit()) return;
    event.preventDefault();
    // Read live on each close so a Settings toggle takes effect without recreating the window.
    if (resources.preferences.get().closeToHide) {
      window.hide();
      return;
    }
    // Close-to-hide is off: closing the window quits the app, which stops a spawned engine.
    deps.requestQuit();
  };

  window.on("close", hideOrQuitOnClose);

  loadRenderer(window, resources);

  return window;
};

const focusMainWindow = (window: BrowserWindow) => {
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
};

export const showMainWindow = Effect.fn("MainWindow.show")(function* (deps: MainWindowDeps) {
  if (deps.shouldQuit()) return;
  const window = deps.openWindows()[0];
  if (window) return focusMainWindow(window);
  const path = yield* Path.Path;
  const rendererUrl = yield* Config.option(Config.String("ELECTRON_RENDERER_URL")).pipe(Effect.orDie);
  const clock = yield* Clock.Clock;
  const preferences = yield* WindowPreferencesStore;
  createMainWindow(deps, {
    rendererUrl: Option.getOrUndefined(rendererUrl),
    rendererFile: path.join(__dirname, "../renderer/index.html"),
    preload: path.join(__dirname, "../preload/index.js"),
    clock,
    preferences,
  });
});
