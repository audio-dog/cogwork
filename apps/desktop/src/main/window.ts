import { is } from "@electron-toolkit/utils";
import { Clock, Config, Effect, Option, Path } from "effect";
import { BrowserWindow, shell } from "electron";
import windowStateKeeper from "electron-window-state";

import icon from "../../resources/icon.png?asset";
import { mainLogger } from "./logger";
import { type WindowPreferencesStoreService, WindowPreferencesStore } from "./window-preferences";

export interface MainWindowDeps {
  readonly shouldQuit: () => boolean;
  readonly requestQuit: () => void;
}

interface RendererSource {
  readonly devUrl: string | undefined;
  readonly file: string;
}

interface MainWindowEnvironment {
  readonly renderer: RendererSource;
  readonly preload: string;
  readonly clock: Clock.Clock;
  readonly preferences: WindowPreferencesStoreService;
}

const loadRenderer = (window: BrowserWindow, renderer: RendererSource): void => {
  if (is.dev && renderer.devUrl) {
    window.loadURL(renderer.devUrl);
  } else {
    window.loadFile(renderer.file);
  }
};

// A GPU/network-service crash disposes the render frame and leaves a white screen that a manual
// refresh can't recover, because the render process is gone. Reload it ourselves — but cap retries
// so a renderer that crashes on every load can't spin in a reload loop.
const maxReloadsPerWindow = 3;
const reloadCooldownMs = 30_000;

const installCrashRecovery = (window: BrowserWindow, environment: MainWindowEnvironment): void => {
  const reloads = { count: 0, firstAt: 0 };

  const reload = (why: string): void => {
    const now = environment.clock.currentTimeMillisUnsafe();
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
    loadRenderer(window, environment.renderer);
  };

  window.webContents.on("render-process-gone", (_event, details) => {
    mainLogger.error(`Render process gone: ${details.reason} (exitCode ${details.exitCode})`);
    if (details.reason !== "clean-exit") reload(`render-process-gone: ${details.reason}`);
  });

  window.webContents.on("unresponsive", () => reload("unresponsive"));
};

const createMainWindow = (deps: MainWindowDeps, environment: MainWindowEnvironment): BrowserWindow => {
  const windowState = windowStateKeeper({ defaultWidth: 1100, defaultHeight: 760 });

  const window = new BrowserWindow({
    x: windowState.x,
    y: windowState.y,
    width: windowState.width,
    height: windowState.height,
    show: false,
    autoHideMenuBar: true,
    ...(process.platform === "linux" ? { icon } : {}),
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hiddenInset" as const, trafficLightPosition: { x: 16, y: 14 } }
      : {
          titleBarStyle: "hidden" as const,
          titleBarOverlay: { color: "#00000000", symbolColor: "#9ca3af", height: 44 },
        }),
    webPreferences: {
      preload: environment.preload,
      sandbox: false,
    },
  });

  windowState.manage(window);
  installCrashRecovery(window, environment);

  window.on("ready-to-show", () => window.show());

  window.webContents.setWindowOpenHandler((details) => {
    // Only hand real web links to the OS — never a file:// or custom-scheme url that shell.openExternal
    // would launch as a local handler.
    const protocol = URL.parse(details.url)?.protocol;
    if (protocol === "https:" || protocol === "http:") shell.openExternal(details.url);
    return { action: "deny" };
  });

  window.on("close", (event) => {
    if (deps.shouldQuit()) return;
    // Read live on each close so a Settings toggle takes effect without recreating the window.
    if (environment.preferences.get().closeToHide) {
      event.preventDefault();
      window.hide();
      return;
    }
    // Close-to-hide is off: closing the window quits the app, which stops a spawned engine.
    event.preventDefault();
    deps.requestQuit();
  });

  loadRenderer(window, environment.renderer);

  return window;
};

const focusMainWindow = (window: BrowserWindow) => {
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
};

export const showMainWindow = Effect.fn("MainWindow.show")(function* (deps: MainWindowDeps) {
  if (deps.shouldQuit()) return;
  const window = BrowserWindow.getAllWindows()[0];
  if (window) return focusMainWindow(window);
  const path = yield* Path.Path;
  const devUrl = yield* Config.option(Config.String("ELECTRON_RENDERER_URL")).pipe(Effect.orDie);
  const clock = yield* Clock.Clock;
  const preferences = yield* WindowPreferencesStore;
  createMainWindow(deps, {
    renderer: { devUrl: Option.getOrUndefined(devUrl), file: path.join(__dirname, "../renderer/index.html") },
    preload: path.join(__dirname, "../preload/index.js"),
    clock,
    preferences,
  });
});
