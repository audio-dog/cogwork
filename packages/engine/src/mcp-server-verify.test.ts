import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";

import { ToolGate } from "./tool-gate";
import {
  linearBearer,
  linearGatedServer,
  noToolListEndpoint,
  toolGateTestLayer,
  VendorCalls,
} from "./tool-gate-fixtures";

describe("MCP server verification", () => {
  it.effect("sends initialize and tools/list to the server with the engine-held bearer", () =>
    Effect.gen(function* () {
      yield* (yield* ToolGate).verify(linearGatedServer);

      assert.deepStrictEqual(
        (yield* Ref.get(yield* VendorCalls)).map(({ method, authorization, protocolVersion }) => ({
          method,
          authorization,
          protocolVersion,
        })),
        [
          { method: "initialize", protocolVersion: undefined },
          { method: "notifications/initialized", protocolVersion: "2025-06-18" },
          { method: "tools/list", protocolVersion: "2025-06-18" },
        ].map((call) => ({ ...call, authorization: `Bearer ${linearBearer}` })),
      );
    }).pipe(Effect.provide(toolGateTestLayer)),
  );

  it.effect("reports a server that fails tools/list after it answers initialize", () =>
    Effect.gen(function* () {
      const failure = yield* (yield* ToolGate)
        .verify({ ...linearGatedServer, endpoint: noToolListEndpoint })
        .pipe(Effect.flip);

      assert.strictEqual(failure.message, "tools/list returned HTTP 503");
    }).pipe(Effect.provide(toolGateTestLayer)),
  );
});
