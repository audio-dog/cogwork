import { dataFolderSetting } from "@cogwork/contracts";
import { makeLiveProcessProfiler, type ProcessProfileInput } from "@cogwork/process-diagnostics";
import * as NodeChildProcessSpawner from "@effect/platform-node/NodeChildProcessSpawner";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { electronApp, optimizer } from "@electron-toolkit/utils";
import {
  Cause,
  Config,
  Effect,
  Exit,
  FileSystem,
  Layer,
  ManagedRuntime,
  Option,
  Path,
  Schema,
  Stream,
  SubscriptionRef,
} from "effect";
import { flow } from "effect/Function";
import {
  app,
  BrowserWindow,
  crashReporter,
  dialog,
  ipcMain,
  Notification,
  powerMonitor,
  shell,
} from "electron";

import appIdentity from "../../app-identity.json";
import { adoptDataFolder } from "./data-folder";
import { resolveDesktopEnvironment } from "./desktop-environment";
import {
  createDesktopNotifications,
  type DesktopNotifications,
  notificationIdFromActivation,
} from "./desktop-notifications";
import { resolveEngineCommand, resolveEngineShutdownBudgets } from "./engine-command";
import { EngineSupervisor, layer as engineSupervisorLayer } from "./engine-supervisor";
import {
  broadcastDesktopNotificationNavigation,
  broadcastDesktopNotificationStatus,
  broadcastEngineStatus,
  broadcastSystemResume,
  registerIpc,
} from "./ipc";
import { engineLoggerLayer, mainLogger, startMainLogging } from "./logger";
import { installShutdownBeforeQuit } from "./quit";
import { isDaemonListening } from "./socket-probe";
import { createTray } from "./tray";
import { waitForDaemonListening } from "./wait-for-socket";
import { type MainWindowDeps, showMainWindow } from "./window";
import {
  layer as windowPreferencesLayer,
  WindowPreferencesStore,
  type WindowPreferencesStoreService,
} from "./window-preferences";

const dataFolder = adoptDataFolder();
const path: Path.Path = Path.Path.pipe(Effect.provide(NodePath.layer), Effect.runSync);
startMainLogging(path.join(dataFolder.desktop, "logs", "main.log"));

const control = { quitting: false };

const requestQuit = () => {
  control.quitting = true;
  app.quit();
};

const socketPath = dataFolder.socket;
const diagnosticsDirectory = dataFolder.root;

const windowDeps: MainWindowDeps = {
  shouldQuit: () => control.quitting,
  requestQuit,
  openWindows: () => BrowserWindow.getAllWindows(),
};

const showWindow = () => {
  runtime.runFork(
    showMainWindow(windowDeps).pipe(
      Effect.tapCause((cause) => Effect.logError("Main window failed to open", { cause })),
    ),
  );
};

const notificationSettingsUrls: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "x-apple.systempreferences:com.apple.Notifications-Settings.extension",
  win32: "ms-settings:notifications",
};

const launchIdentifier = flow(
  Schema.decodeUnknownOption(Schema.Struct({ identifier: Schema.String })),
  Option.map(({ identifier }) => identifier),
  Option.getOrNull,
);

const cogworkUrls = (values: readonly string[]) => values.filter((value) => value.startsWith("cogwork://"));

interface ShellState {
  notifications: DesktopNotifications | null;
  launchIdentifier: string | null;
  pendingUrls: string[];
}

const shellState: ShellState = { notifications: null, launchIdentifier: null, pendingUrls: [] };

const acceptCogworkUrl = (url: string) => {
  const notifications = shellState.notifications;
  if (notifications) return notifications.openUrl(url);
  shellState.pendingUrls.push(url);
};

const makeDesktopNotifications = () =>
  createDesktopNotifications({
    create: (request) => new Notification(request),
    getHistory: () => (process.platform === "darwin" ? Notification.getHistory() : Promise.resolve([])),
    isSupported: () => Notification.isSupported(),
    remove: (id) => {
      if (process.platform === "darwin") Notification.remove(id);
    },
    registerActivation: (listener) => {
      if (process.platform === "win32") {
        Notification.handleActivation(({ arguments: activation }) =>
          listener(notificationIdFromActivation(activation)),
        );
      }
    },
    showWindow,
    navigate: () => broadcastDesktopNotificationNavigation(BrowserWindow.getAllWindows()),
    publishStatus: (status) => broadcastDesktopNotificationStatus(BrowserWindow.getAllWindows(), status),
    logFailure: (message) => mainLogger.error(`OS notification failed: ${message}`),
    openSettings: () => {
      const url = notificationSettingsUrls[process.platform];
      if (!url) return Promise.resolve(false);
      return shell.openExternal(url).then(() => true);
    },
    launchIdentifier: shellState.launchIdentifier,
  });

const optionalEnvironmentString = (name: string) => Config.String(name).pipe(Config.withDefault(undefined));

const engineOverrides = Config.all({
  nodeBinary: optionalEnvironmentString("COGWORK_NODE"),
  engineEntry: optionalEnvironmentString("COGWORK_ENGINE_ENTRY"),
  performanceWorkspace: optionalEnvironmentString("COGWORK_PERFORMANCE_WORKSPACE"),
});

const makeSupervisorLayer = (
  environment: NodeJS.ProcessEnv,
  windowPreferences: WindowPreferencesStoreService,
) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const overrides = yield* engineOverrides;
      const baseDir = app.isPackaged ? process.resourcesPath : path.join(app.getAppPath(), "..", "..");
      const shutdown = resolveEngineShutdownBudgets();
      return engineSupervisorLayer({
        command: () =>
          resolveEngineCommand(path, {
            ...overrides,
            diagnosticsDirectory,
            packaged: app.isPackaged,
            baseDir,
            drainGraceSeconds: shutdown.drainGraceSeconds,
            profiling: windowPreferences.get().profiling,
          }),
        environment: { ...environment, [dataFolderSetting]: dataFolder.root },
        socketPath,
        probe: isDaemonListening,
        awaitReachable: waitForDaemonListening,
        terminateTimeout: shutdown.terminateTimeoutMillis,
      });
    }).pipe(Effect.orDie),
  );

const captureMainProfile = (input: ProcessProfileInput) =>
  makeLiveProcessProfiler().pipe(
    Effect.flatMap((profiler) => profiler.capture(input)),
    Effect.provide(NodeServices.layer),
  );

const publishEngineStatus = Effect.fn("DesktopMain.publishEngineStatus")(function* (
  status: Parameters<typeof broadcastEngineStatus>[1],
) {
  yield* Effect.logInfo("Engine status changed", { status });
  broadcastEngineStatus(BrowserWindow.getAllWindows(), status);
});

const engineStatusPublisherLayer = Layer.effectDiscard(
  Effect.gen(function* () {
    const supervisor = yield* EngineSupervisor;
    yield* SubscriptionRef.changes(supervisor.status).pipe(
      Stream.runForEach(publishEngineStatus),
      Effect.catchCauseIf(
        (cause) => !Cause.hasInterruptsOnly(cause),
        (cause) => Effect.logError("Engine status publisher failed", { cause }),
      ),
      Effect.forkScoped({ startImmediately: true }),
    );
  }),
);

const listenForSystemResume = () => {
  const publish = () => broadcastSystemResume(BrowserWindow.getAllWindows());
  powerMonitor.on("resume", publish);
  return { [Symbol.dispose]: () => powerMonitor.off("resume", publish) };
};

const systemResumePublisherLayer = Layer.effectDiscard(
  Effect.sync(listenForSystemResume).pipe(Effect.acquireDisposable),
);

const nodePlatformLayer = Layer.merge(NodeFileSystem.layer, NodePath.layer);

const prepareDiagnosticsDirectory = Effect.fn("DesktopMain.prepareDiagnosticsDirectory")(function* () {
  const fs = yield* FileSystem.FileSystem;
  yield* fs.makeDirectory(diagnosticsDirectory, { recursive: true, mode: 0o700 });
  yield* fs.chmod(diagnosticsDirectory, 0o700);
}, Effect.orDie);

const diagnosticsDirectoryLayer = Layer.effectDiscard(prepareDiagnosticsDirectory()).pipe(
  Layer.provide(NodeFileSystem.layer),
);

const childProcessSpawnerLayer = NodeChildProcessSpawner.layer.pipe(Layer.provide(nodePlatformLayer));

const windowLayer = windowPreferencesLayer.pipe(Layer.provideMerge(nodePlatformLayer));

const makeRuntimeLayer = (
  environment: NodeJS.ProcessEnv,
  windowPreferences: WindowPreferencesStoreService,
) => {
  const supervisor = makeSupervisorLayer(environment, windowPreferences).pipe(
    Layer.provide(childProcessSpawnerLayer),
  );
  const publisher = engineStatusPublisherLayer.pipe(
    Layer.provide(supervisor),
    Layer.provide(engineLoggerLayer),
  );
  return Layer.mergeAll(
    diagnosticsDirectoryLayer,
    supervisor,
    publisher,
    systemResumePublisherLayer,
    engineLoggerLayer,
  );
};

const mainLayer = Layer.provideMerge(
  Layer.unwrap(
    Effect.gen(function* () {
      const environment = yield* resolveDesktopEnvironment({
        inherited: process.env,
        platform: process.platform,
      });
      const windowPreferences = yield* WindowPreferencesStore;
      return makeRuntimeLayer(environment, windowPreferences);
    }).pipe(Effect.provide(Layer.merge(childProcessSpawnerLayer, engineLoggerLayer))),
  ),
  windowLayer,
);

const runtime = ManagedRuntime.make(mainLayer);

const handleSecondInstance = (notifications: DesktopNotifications, commandLine: readonly string[]) => {
  const urls = cogworkUrls(commandLine);
  if (urls.length === 0) {
    showWindow();
    return;
  }
  urls.forEach((url) => {
    notifications.openUrl(url);
  });
};

const openShell = (notifications: DesktopNotifications) => {
  showWindow();
  [...shellState.pendingUrls, ...cogworkUrls(process.argv)].forEach((url) => {
    notifications.openUrl(url);
  });
  shellState.pendingUrls.length = 0;
  createTray({
    onShow: showWindow,
    onQuit: requestQuit,
  });

  app.on("activate", showWindow);
  app.on("second-instance", (_event, commandLine) => handleSecondInstance(notifications, commandLine));
};

const startEngine = Effect.fn("DesktopMain.startEngine")(function* (notifications: DesktopNotifications) {
  const supervisor = yield* EngineSupervisor;
  const windowPreferences = yield* WindowPreferencesStore;
  registerIpc({
    ipcMain,
    socketPath,
    supervisor,
    windowPreferences,
    diagnosticsDirectory,
    captureMainProfile,
    isTrustedSender: (sender) =>
      BrowserWindow.getAllWindows().some((window) => window.webContents === sender),
    runtime,
    notifications,
    chooseFolder: (sender) => {
      const options = { properties: ["openDirectory" as const] };
      const window = BrowserWindow.getAllWindows().find((candidate) => candidate.webContents === sender);
      const opened = window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options);
      return opened.then((result) => (result.canceled ? null : (result.filePaths[0] ?? null)));
    },
  });

  const startExit = yield* Effect.exit(supervisor.start);
  if (Exit.isFailure(startExit) && Cause.hasInterruptsOnly(startExit.cause)) return;
  if (Exit.isFailure(startExit)) mainLogger.error("Engine startup failed", startExit.cause);
  const status = yield* SubscriptionRef.get(supervisor.status);
  if (status === "adopted" && windowPreferences.get().profiling) {
    yield* windowPreferences.set({ profiling: false });
  }
  openShell(notifications);
});

const logStartupFailure = (exit: Exit.Exit<void>) => {
  if (Exit.isFailure(exit) && !Cause.hasInterruptsOnly(exit.cause)) {
    mainLogger.error("Desktop startup failed", exit.cause);
  }
};

const startShell = () => {
  app.on("before-quit", () => {
    control.quitting = true;
    shellState.notifications?.closeAll();
  });
  installShutdownBeforeQuit(app, () => runtime.dispose());
  electronApp.setAppUserModelId(appIdentity.appId);
  app.on("browser-window-created", (_event, window) => optimizer.watchWindowShortcuts(window));

  // GPU/utility/network-service crashes (the `exit_code=15` that starts the white-screen cascade)
  // surface here rather than only on stderr, so they land in the same node logs as everything else.
  app.on("child-process-gone", (_event, details) => {
    const label = details.name ?? details.serviceName ?? details.type;
    mainLogger.error(`Child process gone: ${label} — ${details.reason} (exitCode ${details.exitCode})`);
  });
  app.on("render-process-gone", (_event, _contents, details) => {
    mainLogger.error(`Render process gone: ${details.reason} (exitCode ${details.exitCode})`);
  });

  const notifications: DesktopNotifications = Effect.runSync(makeDesktopNotifications());
  shellState.notifications = notifications;
  return runtime.runPromiseExit(startEngine(notifications)).then(logStartupFailure);
};

const bootstrap = () => {
  crashReporter.start({ uploadToServer: false });
  app.setAsDefaultProtocolClient("cogwork");
  app.once("ready", (_event, launchInfo) => {
    shellState.launchIdentifier = launchIdentifier(launchInfo);
  });
  app.on("open-url", (event, url) => {
    event.preventDefault();
    acceptCogworkUrl(url);
  });
  void app.whenReady().then(startShell);
};

if (app.requestSingleInstanceLock()) {
  bootstrap();
} else {
  app.quit();
}
