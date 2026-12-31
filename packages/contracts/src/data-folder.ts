import * as Config from "effect/Config";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Path from "effect/Path";

export const dataFolderSetting = "COGWORK_HOME";

// `sockaddr_un.sun_path` holds 104 bytes on macOS, the closing NUL included. Node truncates a longer
// path without an error, so two data folders with a long shared prefix would share one socket.
const socketPathLimitBytes = 103;

export interface DataFolder {
  readonly root: string;
  readonly socket: string;
  readonly controlStore: string;
  readonly credentials: string;
  readonly desktop: string;
  readonly settings: string;
  readonly keybindings: string;
  readonly projects: string;
  readonly cache: {
    readonly controlStoreBackups: string;
    readonly crashDumps: string;
    readonly desktopLog: string;
    readonly desktopSession: string;
    readonly diagnostics: string;
    readonly performanceEvidence: string;
    readonly runPlans: string;
    readonly schemas: string;
    readonly settings: string;
    readonly telemetryStore: string;
  };
}

export class DataFolderError extends Data.TaggedError("DataFolderError")<{
  readonly message: string;
}> {}

const cacheAt = (path: Path.Path, cache: string) => ({
  controlStoreBackups: path.join(cache, "backups"),
  crashDumps: path.join(cache, "crash-dumps"),
  desktopLog: path.join(cache, "logs", "main.log"),
  desktopSession: path.join(cache, "desktop"),
  diagnostics: path.join(cache, "diagnostics"),
  performanceEvidence: path.join(cache, "perf"),
  runPlans: path.join(cache, "run-plans"),
  schemas: path.join(cache, "schemas"),
  settings: path.join(cache, "settings"),
  telemetryStore: path.join(cache, "telemetry.db"),
});

const layoutAt = (path: Path.Path, root: string): DataFolder => ({
  root,
  socket: path.join(root, "cogwork.sock"),
  controlStore: path.join(root, "control.db"),
  credentials: path.join(root, "credentials.json"),
  desktop: path.join(root, "desktop"),
  settings: path.join(root, "settings.jsonc"),
  keybindings: path.join(root, "keybindings.jsonc"),
  projects: path.join(root, "projects"),
  cache: cacheAt(path, path.join(root, "cache")),
});

export const resolveDataFolder = Effect.fn("DataFolder.resolve")(function* (homeDirectory: string) {
  const path = yield* Path.Path;
  const configured = yield* Config.option(Config.String(dataFolderSetting));
  if (Option.isSome(configured) && !path.isAbsolute(configured.value)) {
    return yield* new DataFolderError({
      message: `${dataFolderSetting} must be an absolute path, and it is "${configured.value}"`,
    });
  }
  const folder = layoutAt(
    path,
    Option.match(configured, {
      onNone: () => path.join(homeDirectory, ".cogwork"),
      onSome: (value) => path.resolve(value),
    }),
  );
  const socketBytes = new TextEncoder().encode(folder.socket).byteLength;
  if (socketBytes > socketPathLimitBytes) {
    return yield* new DataFolderError({
      message: `The daemon socket ${folder.socket} is ${socketBytes} bytes, and the limit is ${socketPathLimitBytes}. Set ${dataFolderSetting} to a shorter path.`,
    });
  }
  return folder;
});
