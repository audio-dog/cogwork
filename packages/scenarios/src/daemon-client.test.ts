import { assert, describe, it } from "@effect/vitest";
import { Effect, Fiber } from "effect";
import { TestClock } from "effect/testing";

import { DaemonUnreachable, sendCommand } from "./daemon-client.ts";

describe("sendCommand", () => {
  it.effect("waits 10 seconds for a daemon that does not listen, then fails", () =>
    Effect.gen(function* () {
      const sent = yield* sendCommand("/nonexistent", "GetStatus", undefined).pipe(
        Effect.flip,
        Effect.forkChild({ startImmediately: true }),
      );
      yield* TestClock.adjust("9 seconds");
      assert.isUndefined(sent.pollUnsafe());
      yield* TestClock.adjust("1 second");
      const failure = yield* Fiber.join(sent);
      assert.deepStrictEqual(failure.cause, new DaemonUnreachable({ socket: "/nonexistent/cogwork.sock" }));
    }),
  );
});
