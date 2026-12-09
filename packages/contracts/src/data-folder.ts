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
  readonly telemetryStore: string;
  readonly credentials: string;
  readonly desktop: string;
}

export class DataFolderError extends Data.TaggedError("DataFolderError")<{
  readonly message: string;
}> {}

const layoutAt = (path: Path.Path, root: string): DataFolder => ({
  root,
  socket: path.join(root, "cogwork.sock"),
  controlStore: path.join(root, "control.db"),
  telemetryStore: path.join(root, "telemetry.db"),
  credentials: path.join(root, "credentials.json"),
  desktop: path.join(root, "desktop"),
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
