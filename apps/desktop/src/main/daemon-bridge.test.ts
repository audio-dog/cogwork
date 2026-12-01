import * as net from "node:net";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, it } from "@effect/vitest";
import { Deferred, Effect, Exit, FileSystem, Path, Scope } from "effect";

import { createDaemonBridgePort } from "./daemon-bridge";

const socketInTempDir = Effect.fn("DaemonBridgeTest.socketInTempDir")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cf-bridge-" });
  return path.join(directory, name);
});

const listen = (socketPath: string, onConnection: (socket: net.Socket) => void) =>
  Effect.acquireRelease(
    Effect.callback<net.Server>((resume) => {
      const server = net.createServer(onConnection);
      server.listen(socketPath, () => resume(Effect.succeed(server)));
    }),
    (server) =>
      Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      }),
  );

const sink = { onData: () => {}, onClosed: () => {} };

it.live("relays opaque frames and closes the socket with its owning scope", () =>
  Effect.gen(function* () {
    const socketPath = yield* socketInTempDir("daemon.sock");
    const connection = Deferred.makeUnsafe<net.Socket>();
    const received = Deferred.makeUnsafe<string>();
    const closed = Deferred.makeUnsafe<void>();
    yield* listen(socketPath, (socket) => {
      Deferred.doneUnsafe(connection, Effect.succeed(socket));
      socket.once("data", (chunk) => Deferred.doneUnsafe(received, Effect.succeed(chunk.toString())));
      socket.once("close", () => Deferred.doneUnsafe(closed, Effect.void));
    });
    const scope = yield* Effect.acquireRelease(Scope.make(), (owned) => Scope.close(owned, Exit.void));

    const port = yield* createDaemonBridgePort(socketPath, sink).pipe(Scope.provide(scope));
    yield* port.connect;
    yield* port.send("opaque frame");

    assert.strictEqual(yield* Deferred.await(received), "opaque frame");
    yield* Scope.close(scope, Exit.void);
    yield* Deferred.await(closed);
    assert.isTrue((yield* Deferred.await(connection)).destroyed);
  }).pipe(Effect.provide(NodeServices.layer)),
);

it.live("interrupts a pending connection when its owning scope closes", () =>
  Effect.gen(function* () {
    const socketPath = yield* socketInTempDir("missing.sock");
    const scope = yield* Effect.acquireRelease(Scope.make(), (owned) => Scope.close(owned, Exit.void));

    const port = yield* createDaemonBridgePort(socketPath, sink).pipe(Scope.provide(scope));
    yield* Scope.close(scope, Exit.void);

    const exit = yield* Effect.exit(port.connect);

    assert.isTrue(Exit.hasInterrupts(exit));
  }).pipe(Effect.provide(NodeServices.layer)),
);
