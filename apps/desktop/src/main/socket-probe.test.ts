import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { Effect } from "effect";

import { listen, socketInTempDir } from "./socket-fixtures";
import { isDaemonListening } from "./socket-probe";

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
