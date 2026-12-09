import { type DataFolder, resolveDataFolder } from "@cogwork/contracts";
import * as NodePath from "@effect/platform-node/NodePath";
import { Effect, Result } from "effect";
import { app, dialog } from "electron";

const refuseToStart = (message: string) => {
  dialog.showErrorBox("Cogwork cannot start", message);
  return process.exit(1);
};

// Electron keys the single-instance lock, the session data, and the crash dumps on `userData`, so
// it must point into the data folder before the lock is requested and before `ready`.
export const adoptDataFolder = () => {
  const folder: DataFolder = resolveDataFolder(app.getPath("home")).pipe(
    Effect.provide(NodePath.layer),
    Effect.result,
    Effect.runSync,
    Result.getOrElse((error) => refuseToStart(error.message)),
  );
  app.setPath("userData", folder.desktop);
  return folder;
};
