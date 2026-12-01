import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";

import { listen, socketInTempDir } from "./socket-fixtures";
import { waitForDaemonListening } from "./wait-for-socket";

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
