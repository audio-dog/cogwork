// PROTOTYPE, not for a pull request. The one file that names `effect/ai` (ADR 0058). It serves the
// Tools of the Tool host from one MCP endpoint at `/mcp`. The token of a request selects the
// thread, and a request with no known token gets the HTTP status 401 before MCP sees it.
import { McpProtocol, McpSchema, McpServer } from "effect/ai";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import { HttpRouter, HttpServerRequest, HttpServerResponse } from "effect/http";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";

import {
  ToolHost,
  type CallRequest,
  type ThreadGrant,
  type ToolDescriptor,
  type ToolOutcome,
} from "./tool-host.ts";

class RequestGrant extends Context.Service<RequestGrant, ThreadGrant>()(
  "@cogwork/probe/mcp-endpoint/RequestGrant",
) {}

class CallMeta extends Context.Service<CallMeta, CallRequest["meta"]>()(
  "@cogwork/probe/mcp-endpoint/CallMeta",
) {}

const unauthorized = HttpServerResponse.jsonUnsafe(
  { error: "invalid_cogwork_token", message: "This request has no token of a live Harness process." },
  {
    status: 401,
    headers: { "cache-control": "no-store", "www-authenticate": 'Bearer error="invalid_token"' },
  },
);

const bearerToken = (request: HttpServerRequest.HttpServerRequest) => {
  const [scheme, token] = (request.headers.authorization ?? "").split(" ");
  return scheme?.toLowerCase() === "bearer" ? (token ?? "") : "";
};

const tokenGate = HttpRouter.middleware<{ provides: RequestGrant }>()(
  Effect.gen(function* () {
    const host = yield* ToolHost;
    return Effect.fnUntraced(function* (httpEffect) {
      const request = yield* HttpServerRequest.HttpServerRequest;
      const grant = yield* host.resolve(bearerToken(request));
      if (grant === undefined) return unauthorized;
      return yield* Effect.provideService(httpEffect, RequestGrant, grant);
    });
  }),
).layer;

const metaOf = (payload: unknown) =>
  Predicate.hasProperty(payload, "_meta") && Predicate.isReadonlyObject(payload._meta)
    ? payload._meta
    : undefined;

// `call` of a tool source gets the arguments only. The middleware gets the full `tools/call`
// request, and that request has the `_meta` with the call id of the Harness.
const callMeta = McpServer.middleware<{ provides: CallMeta }>()((effect, { payload }) =>
  Effect.provideService(effect, CallMeta, metaOf(payload)),
);

const toMcpTool = (tool: ToolDescriptor) =>
  new McpSchema.Tool({
    name: tool.name,
    description: tool.description,
    inputSchema: { type: "object", ...tool.inputSchema },
    annotations: {
      readOnlyHint: tool.annotations.readOnly,
      destructiveHint: tool.annotations.destructive,
      idempotentHint: tool.annotations.idempotent,
      openWorldHint: tool.annotations.openWorld,
    },
  });

// The result has no `structuredContent`, and the Tool list has no `outputSchema`. With them,
// `@cursor/sdk` replaces a Tool failure with its own schema error, and Codex gives the model the
// structured content only, so an image does not reach the agent.
const toCallToolResult = (outcome: ToolOutcome) =>
  new McpSchema.CallToolResult({
    isError: !outcome.ok,
    content: [
      { type: "text", text: JSON.stringify(outcome.ok ? outcome.value : outcome.failure) },
      ...(outcome.ok ? outcome.images : []).map((image) => ({ type: "image" as const, ...image })),
    ],
  });

const tools = Layer.unwrap(
  Effect.gen(function* () {
    const host = yield* ToolHost;
    return McpServer.toolSource({
      list: Effect.map(RequestGrant, (grant) => host.list(grant).map(toMcpTool)),
      call: Effect.fnUntraced(function* (name, input) {
        const grant = yield* RequestGrant;
        const { protocolVersion, clientInfo } = yield* McpSchema.McpRequestContext;
        const outcome = yield* host.call(grant, name, input, {
          meta: yield* CallMeta,
          protocolVersion,
          client: clientInfo === undefined ? undefined : `${clientInfo.name} ${clientInfo.version}`,
        });
        return toCallToolResult(outcome);
      }),
    });
  }),
).pipe(Layer.provide(callMeta.layer));

// The first protocol is the one that the endpoint offers to a client that asks for an unknown version.
const protocols = [
  McpProtocol.v2025_11_25,
  McpProtocol.v2025_06_18,
  McpProtocol.v2025_03_26,
  McpProtocol.v2024_11_05,
] as const;

export const layer = McpServer.layerHttp({
  name: "cogwork",
  version: "0.0.0",
  path: "/mcp",
  protocols,
  registrations: tools,
}).pipe(Layer.provide(tokenGate));
