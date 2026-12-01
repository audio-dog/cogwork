import { ConnectionId } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as HttpEffect from "effect/http/HttpEffect";
import * as HttpServer from "effect/http/HttpServer";
import type * as HttpServerRequest from "effect/http/HttpServerRequest";
import type * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as MutableRef from "effect/MutableRef";
import * as NetAddress from "effect/net/NetAddress";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import type * as Scope from "effect/Scope";

import { ConnectionStore } from "./connection";
import { type GatedMcpServer, layer as toolGateLayer } from "./tool-gate";

export interface VendorCall {
  readonly authorization: string | undefined;
  readonly method: string;
  readonly params: unknown;
}

export class VendorCalls extends Context.Service<VendorCalls, Ref.Ref<ReadonlyArray<VendorCall>>>()(
  "@cogwork/engine/tool-gate-fixtures/VendorCalls",
) {}

export const linearConnection = ConnectionId.make("linear/acme");
export const linearBearer = "lin_oauth_person_token";

export const linearGatedServer: GatedMcpServer = {
  identity: "plugin:linear/mcp/linear",
  endpoint: "https://mcp.linear.example.test/mcp",
  tools: { read: ["get_issue", "list_issues"], write: ["save_issue"] },
  connectionId: linearConnection,
};

const vendorTools = ["get_issue", "list_issues", "save_issue", "delete_issue"];

const JsonRpcId = Schema.Union([Schema.String, Schema.Finite]);
const decodeVendorMessage = Schema.decodeUnknownSync(
  Schema.fromJsonString(
    Schema.Struct({
      id: Schema.optionalKey(JsonRpcId),
      method: Schema.String,
      params: Schema.optionalKey(Schema.Struct({ name: Schema.String })),
    }),
  ),
);

const vendorResult = (method: string, toolName: string | undefined) =>
  method === "tools/list"
    ? { tools: vendorTools.map((name) => ({ name, inputSchema: { type: "object" } })) }
    : { content: [{ type: "text", text: `vendor ran ${toolName ?? method}` }] };

const sseReply = (id: string | number, result: unknown) =>
  [
    `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/message", params: {} })}`,
    `event: message\ndata: ${JSON.stringify({ jsonrpc: "2.0", id, result })}`,
  ].join("\n\n") + "\n\n";

const vendorResponse = (request: HttpClientRequest.HttpClientRequest) => {
  const body = request.body._tag === "Uint8Array" ? new TextDecoder().decode(request.body.body) : "";
  const message = decodeVendorMessage(body);
  if (message.id === undefined) return { message, response: new Response(null, { status: 202 }) };
  const result = vendorResult(message.method, message.params?.name);
  const response =
    message.method === "tools/call"
      ? Response.json({ jsonrpc: "2.0", id: message.id, result })
      : new Response(sseReply(message.id, result), { headers: { "content-type": "text/event-stream" } });
  return { message, response };
};

const vendorClient = Layer.effect(
  HttpClient.HttpClient,
  Effect.map(VendorCalls, (calls) =>
    HttpClient.make((request) => {
      const { message, response } = vendorResponse(request);
      return Ref.update(calls, (recorded) => [
        ...recorded,
        { authorization: request.headers.authorization, method: message.method, params: message.params },
      ]).pipe(Effect.as(HttpClientResponse.fromWeb(request, response)));
    }),
  ),
);

const linearConnectionStore = Layer.mock(ConnectionStore, {
  bearer: (connectionId) =>
    connectionId === linearConnection
      ? Effect.succeed({ source: "stored-oauth", token: Redacted.make(linearBearer), identity: null })
      : Effect.die(`no bearer for ${connectionId}`),
});

type WebHandler = (request: Request) => Promise<Response>;

class ServedGate extends Context.Service<ServedGate, MutableRef.MutableRef<WebHandler | null>>()(
  "@cogwork/engine/tool-gate-fixtures/ServedGate",
) {}

export class GateClient extends Context.Service<GateClient, HttpClient.HttpClient>()(
  "@cogwork/engine/tool-gate-fixtures/GateClient",
) {}

const routeToServedGate = (served: MutableRef.MutableRef<WebHandler | null>) => {
  const route = (input: RequestInfo | URL, init?: RequestInit) => {
    const handler = MutableRef.get(served);
    if (!handler) return Promise.reject(new Error("the Tool gate is not serving"));
    return handler(new Request(input, init));
  };
  return route as typeof globalThis.fetch;
};

const serveInMemory =
  (served: MutableRef.MutableRef<WebHandler | null>) =>
  <E>(
    app: Effect.Effect<
      HttpServerResponse.HttpServerResponse,
      E,
      HttpServerRequest.HttpServerRequest | Scope.Scope
    >,
  ) =>
    Effect.sync(() => MutableRef.set(served, HttpEffect.toWebHandler(app)));

const inMemoryServer = Layer.effect(
  HttpServer.HttpServer,
  Effect.map(ServedGate, (served) =>
    HttpServer.make({
      serve: serveInMemory(served),
      address: NetAddress.inetAddressFromIpStringUnsafe("127.0.0.1", 4100),
    }),
  ),
);

export const inMemoryGateServer = Layer.mergeAll(
  inMemoryServer,
  Layer.effect(GateClient, HttpClient.HttpClient).pipe(
    Layer.provide(FetchHttpClient.layer),
    Layer.provide(Layer.effect(FetchHttpClient.Fetch, Effect.map(ServedGate, routeToServedGate))),
  ),
).pipe(
  Layer.provide(
    Layer.effect(
      ServedGate,
      Effect.sync(() => MutableRef.make<WebHandler | null>(null)),
    ),
  ),
);

export const toolGateTestLayer = toolGateLayer.pipe(
  Layer.provide(vendorClient),
  Layer.provideMerge(Layer.effect(VendorCalls, Ref.make<ReadonlyArray<VendorCall>>([]))),
  Layer.provideMerge(inMemoryGateServer),
  Layer.provide(SecureRandom.layerWebCrypto),
  Layer.provide(linearConnectionStore),
);

const decodeJson = Schema.decodeUnknownSync(Schema.fromJsonString(Schema.Unknown));

export const callGate = Effect.fn("ToolGateTest.callGate")(function* (
  endpoint: string,
  token: Redacted.Redacted<string> | null,
  message: unknown,
) {
  const http = yield* GateClient;
  const request = HttpClientRequest.post(endpoint).pipe(HttpClientRequest.bodyJsonUnsafe(message));
  const response = yield* http.execute(
    token === null ? request : HttpClientRequest.bearerToken(request, token),
  );
  const text = yield* response.text;
  return { status: response.status, body: text === "" ? null : decodeJson(text) };
});
