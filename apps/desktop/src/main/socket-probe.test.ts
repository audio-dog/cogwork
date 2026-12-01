import * as net from "node:net";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem, Path } from "effect";

import { isDaemonListening } from "./socket-probe";

const socketInTempDir = Effect.fn("SocketProbeTest.socketInTempDir")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cf-probe-" });
  return path.join(directory, name);
});

const listen = (socketPath: string) =>
  Effect.acquireRelease(
    Effect.callback<net.Server>((resume) => {
      const server = net.createServer();
      server.listen(socketPath, () => resume(Effect.succeed(server)));
    }),
    (server) =>
      Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      }).pipe(Effect.provide(NodeServices.layer)),
  );

describe("isDaemonListening", () => {
  it.live("returns true when a server is bound to the socket", () =>
    Effect.gen(function* () {
      const socketPath = yield* socketInTempDir("live.sock");
      yield* listen(socketPath);

      assert.isTrue(yield* isDaemonListening(socketPath));
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("returns false when nothing is listening", () =>
    Effect.gen(function* () {
      const socketPath = yield* socketInTempDir("missing.sock");

      assert.isFalse(yield* isDaemonListening(socketPath));
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
