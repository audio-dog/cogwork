import { type DataFolder, resolveDataFolder } from "@cogwork/contracts";
import * as NodePath from "@effect/platform-node/NodePath";
import { Effect, Result } from "effect";
import { dialog } from "electron";

export interface DataFolderApp {
  readonly commandLine: { appendSwitch(name: "disk-cache-size", value: string): void };
  getPath(name: "home"): string;
  requestSingleInstanceLock(): boolean;
  setPath(name: "userData" | "sessionData" | "crashDumps", path: string): void;
}

const refuseToStart = (message: string) => {
  dialog.showErrorBox("Cogwork cannot start", message);
  return process.exit(1);
};

// `disk-cache-size` is in bytes and bounds only the HTTP cache. Chromium sets the limit of the code
// cache from the free disk space, and Electron has no switch for it.
const httpCacheLimitBytes = 128 * 1024 * 1024;

// Electron keys the single-instance lock on `userData`, and it reads the three paths and the switch
// when it starts the browser, so set them before the lock is requested and before `ready`.
export const setDataFolderPaths = (app: DataFolderApp, folder: DataFolder) => {
  app.setPath("userData", folder.desktop);
  app.setPath("sessionData", folder.cache.desktopSession);
  app.setPath("crashDumps", folder.cache.crashDumps);
  app.commandLine.appendSwitch("disk-cache-size", String(httpCacheLimitBytes));
};

export const adoptDataFolder = (app: DataFolderApp) => {
  const folder: DataFolder = resolveDataFolder(app.getPath("home")).pipe(
    Effect.provide(NodePath.layer),
    Effect.result,
    Effect.runSync,
    Result.getOrElse((error) => refuseToStart(error.message)),
  );
  setDataFolderPaths(app, folder);
  return folder;
};

export const lockDataFolder = (app: DataFolderApp) => {
  const dataFolder = adoptDataFolder(app);
  return { dataFolder, hasSingleInstanceLock: app.requestSingleInstanceLock() };
};
