import * as NodeSocketServer from "@effect/platform-node/NodeSocketServer";
import { Effect, FileSystem, Path } from "effect";

export const socketInTempDir = Effect.fn("SocketFixtures.socketInTempDir")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cf-socket-" });
  return path.join(directory, name);
});

export const listen = (socketPath: string) => NodeSocketServer.make({ path: socketPath });
