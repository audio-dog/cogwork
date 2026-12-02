import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { ToolGate } from "./tool-gate";
import {
  linearBearer,
  linearGatedServer,
  noInitializeEndpoint,
  noToolListEndpoint,
  toolGateTestLayer,
  VendorCalls,
} from "./tool-gate-fixtures";

describe("MCP server verification", () => {
  it.effect("sends initialize and tools/list to the server with the engine-held bearer", () =>
    Effect.gen(function* () {
      yield* (yield* ToolGate).verify(linearGatedServer);

      assert.deepStrictEqual(
        (yield* Ref.get(yield* VendorCalls)).map(({ method, authorization }) => ({ method, authorization })),
        ["initialize", "notifications/initialized", "tools/list"].map((method) => ({
          method,
          authorization: `Bearer ${linearBearer}`,
        })),
      );
    }).pipe(Effect.provide(toolGateTestLayer)),
  );

  it.effect.each([
    { endpoint: noInitializeEndpoint, reason: "initialize returned HTTP 503" },
    { endpoint: noToolListEndpoint, reason: "tools/list returned HTTP 503" },
  ])("reports a server whose $reason", ({ endpoint, reason }) =>
    Effect.gen(function* () {
      const failure = yield* (yield* ToolGate).verify({ ...linearGatedServer, endpoint }).pipe(Effect.flip);

      assert.strictEqual(failure.message, reason);
    }).pipe(Effect.provide(toolGateTestLayer)),
  );
});
