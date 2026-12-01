import * as net from "node:net";

import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, FileSystem, Fiber, Path } from "effect";
import { TestClock } from "effect/testing";

import { waitForDaemonListening } from "./wait-for-socket";

const socketInTempDir = Effect.fn("WaitForSocketTest.socketInTempDir")(function* (name: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const directory = yield* fs.makeTempDirectoryScoped({ prefix: "cf-ready-" });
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

describe("waitForDaemonListening", () => {
  it.live("resolves true when the socket is already listening", () =>
    Effect.gen(function* () {
      const socketPath = yield* socketInTempDir("live.sock");
      yield* listen(socketPath);

      assert.isTrue(yield* waitForDaemonListening(socketPath));
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.live("resolves once a server binds the socket after the wait begins", () =>
    Effect.gen(function* () {
      const socketPath = yield* socketInTempDir("late.sock");
      const [listening] = yield* Effect.all([waitForDaemonListening(socketPath), listen(socketPath)], {
        concurrency: "unbounded",
      });

      assert.isTrue(listening);
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.effect("fails with a typed timeout when the socket never listens", () =>
    Effect.gen(function* () {
      const socketPath = yield* socketInTempDir("never.sock");
      const waiting = yield* Effect.forkChild(waitForDaemonListening(socketPath));
      yield* Effect.yieldNow;
      yield* TestClock.adjust("10 seconds");

      const error = yield* Fiber.join(waiting).pipe(Effect.flip);

      assert.strictEqual(error._tag, "DaemonReachabilityError");
      assert.strictEqual(error.deadline, "10 seconds");
    }).pipe(Effect.provide(NodeServices.layer)),
  );
});
