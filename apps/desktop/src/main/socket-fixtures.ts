import * as net from "node:net";

import { Effect, FileSystem, Path } from "effect";

export const socketInTempDir = Effect.fn("SocketFixtures.socketInTempDir")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cf-socket-" });
  return path.join(directory, name);
});

export const listen = (socketPath: string) =>
  Effect.acquireRelease(
    Effect.callback<net.Server>((resume) => {
      const server = net.createServer();
      server.listen(socketPath, () => resume(Effect.succeed(server)));
    }),
    (server) =>
      Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      }),
  );
