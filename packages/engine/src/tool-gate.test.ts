import type { RunPlanPolicyProfile } from "@cogwork/contracts";
import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";

import { ToolGate } from "./tool-gate";
import {
  callGate,
  linearBearer,
  linearGatedServer,
  toolGateTestLayer,
  VendorCalls,
} from "./tool-gate-fixtures";

const testLayer = toolGateTestLayer;

const callTool = (name: string) => ({
  jsonrpc: "2.0",
  id: `call-${name}`,
  method: "tools/call",
  params: { name, arguments: {} },
});

const decodeListedNames = Schema.decodeUnknownSync(
  Schema.Struct({ result: Schema.Struct({ tools: Schema.Array(Schema.Struct({ name: Schema.String })) }) }),
);

const openLinear = Effect.fn("ToolGateTest.openLinear")(function* (profile: RunPlanPolicyProfile) {
  const gate = yield* ToolGate;
  const tokens = yield* gate.open(profile, [linearGatedServer]);
  const token = tokens.get(linearGatedServer.identity) ?? null;
  return (message: unknown) => callGate(gate.endpoint, token, message);
});

describe("ToolGate", () => {
  it.effect.each([
    { profile: "read-only" as const, listed: ["get_issue", "list_issues"] },
    { profile: "full" as const, listed: ["get_issue", "list_issues", "save_issue"] },
  ])("lists only the Tools the server file allows for a $profile Run", ({ profile, listed }) =>
    Effect.gen(function* () {
      const call = yield* openLinear(profile);

      const reply = yield* call({ jsonrpc: "2.0", id: 1, method: "tools/list" });

      assert.deepStrictEqual(
        decodeListedNames(reply.body).result.tools.map(({ name }) => name),
        listed,
      );
    }).pipe(Effect.provide(testLayer)),
  );

  it.effect("refuses a Tool the file does not allow and calls an allowed one with the vendor bearer", () =>
    Effect.gen(function* () {
      const call = yield* openLinear("read-only");

      const refused = yield* Effect.forEach(["delete_issue", "save_issue"], (name) => call(callTool(name)));
      const allowed = yield* call(callTool("get_issue"));

      assert.deepStrictEqual(
        {
          refused: refused.map(({ body }) => body),
          allowed: allowed.body,
          vendorCalls: yield* Ref.get(yield* VendorCalls),
        },
        {
          refused: ["delete_issue", "save_issue"].map((name) => ({
            jsonrpc: "2.0",
            id: `call-${name}`,
            error: { code: -32602, message: "The Tool gate does not allow this Tool for the Run" },
          })),
          allowed: {
            jsonrpc: "2.0",
            id: "call-get_issue",
            result: { content: [{ type: "text", text: "vendor ran get_issue" }] },
          },
          vendorCalls: [
            {
              authorization: `Bearer ${linearBearer}`,
              method: "tools/call",
              params: { name: "get_issue" },
            },
          ],
        },
      );
    }).pipe(Effect.provide(testLayer)),
  );
});
