import * as Effect from "effect/Effect";
import * as Sse from "effect/encoding/Sse";
import * as Filter from "effect/Filter";
import * as Headers from "effect/http/Headers";
import type * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Option from "effect/Option";
import type * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

export interface GateRegistration {
  readonly endpoint: string;
  readonly tools: ReadonlySet<string>;
  readonly bearer: Effect.Effect<Redacted.Redacted<string> | null, { readonly message: string }>;
}

const vendorCallDeadline = "2 minutes";
const forwardedHeaders = ["mcp-session-id", "mcp-protocol-version"];
const forwardedMethods = new Set([
  "initialize",
  "notifications/initialized",
  "notifications/cancelled",
  "ping",
  "tools/list",
  "tools/call",
]);

const JsonRpcId = Schema.Union([Schema.String, Schema.Finite]);
const JsonObject = Schema.Record(Schema.String, Schema.Unknown);
const GateMessage = Schema.Struct({
  jsonrpc: Schema.Literal("2.0"),
  id: Schema.optionalKey(JsonRpcId),
  method: Schema.String,
  params: Schema.optionalKey(Schema.Unknown),
});
export type GateMessage = typeof GateMessage.Type;
const VendorReply = Schema.Union([
  Schema.StructWithRest(Schema.Struct({ id: JsonRpcId, result: JsonObject }), [JsonObject]),
  Schema.StructWithRest(Schema.Struct({ id: JsonRpcId, error: Schema.Unknown }), [JsonObject]),
]);
type VendorReply = typeof VendorReply.Type;

const decodeGateMessage = Schema.decodeUnknownOption(Schema.fromJsonString(GateMessage));
const decodeVendorReply = Schema.decodeUnknownOption(Schema.fromJsonString(VendorReply));
const NamedTool = Schema.Struct({ name: Schema.String });
const decodeNamed = Schema.decodeUnknownOption(NamedTool);
const decodeToolList = Schema.decodeUnknownOption(
  Schema.StructWithRest(Schema.Struct({ tools: Schema.Array(Schema.Unknown) }), [JsonObject]),
);

const isAllowed =
  (tools: ReadonlySet<string>) =>
  ({ name }: typeof NamedTool.Type) =>
    tools.has(name);

const rpcError = (id: GateMessage["id"], code: number, message: string) =>
  HttpServerResponse.jsonUnsafe({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

const refusals = [
  {
    refuses: (message: GateMessage) => !forwardedMethods.has(message.method),
    code: -32601,
    reason: "The Tool gate does not pass this method",
  },
  {
    refuses: (message: GateMessage, tools: ReadonlySet<string>) =>
      message.method === "tools/call" && !Option.exists(decodeNamed(message.params), isAllowed(tools)),
    code: -32602,
    reason: "The Tool gate does not allow this Tool for the Run",
  },
];

const listedToolsOnly = (reply: VendorReply, tools: ReadonlySet<string>) => {
  const listed = decodeToolList(reply.result);
  if (Option.isNone(listed)) return reply;
  return {
    ...reply,
    result: {
      ...listed.value,
      tools: listed.value.tools.filter((tool) => Option.exists(decodeNamed(tool), isAllowed(tools))),
    },
  };
};

const passedHeaders = (headers: Headers.Headers) =>
  Object.fromEntries(
    forwardedHeaders.flatMap((name) =>
      Option.toArray(Headers.get(headers, name)).map((value) => [name, value]),
    ),
  );

export const vendorRequest = (
  endpoint: string,
  message: GateMessage,
  headers: Headers.Headers,
  bearer: Redacted.Redacted<string> | null,
) => {
  const request = HttpClientRequest.post(endpoint).pipe(
    HttpClientRequest.bodyJsonUnsafe(message),
    HttpClientRequest.setHeaders({
      accept: "application/json, text/event-stream",
      ...passedHeaders(headers),
    }),
  );
  return bearer === null ? request : HttpClientRequest.bearerToken(request, bearer);
};

export const replyTexts = (response: HttpClientResponse.HttpClientResponse) => {
  const contentType = Option.getOrElse(Headers.get(response.headers, "content-type"), () => "");
  if (!contentType.includes("text/event-stream")) return Stream.fromEffect(response.text);
  return response.stream.pipe(
    Stream.decodeText(),
    Stream.pipeThroughChannel(Sse.decode()),
    Stream.map(({ data }) => data),
  );
};

const forward = Effect.fn("ToolGate.forward")(function* (
  client: HttpClient.HttpClient,
  registration: GateRegistration,
  message: GateMessage,
  headers: Headers.Headers,
) {
  const bearer = yield* registration.bearer;
  const response = yield* client.execute(vendorRequest(registration.endpoint, message, headers, bearer));
  if (message.id === undefined) return HttpServerResponse.empty({ status: 202 });
  if (response.status >= 300)
    return HttpServerResponse.text(yield* response.text, { status: response.status });
  const reply = yield* replyTexts(response).pipe(
    Stream.filterMap(
      Filter.fromPredicateOption((text: string) =>
        Option.filter(decodeVendorReply(text), ({ id }) => id === message.id),
      ),
    ),
    Stream.runHead,
  );
  if (Option.isNone(reply)) return HttpServerResponse.text("The MCP server sent no reply", { status: 502 });
  const listed =
    message.method === "tools/list" ? listedToolsOnly(reply.value, registration.tools) : reply.value;
  return HttpServerResponse.jsonUnsafe(listed, { headers: passedHeaders(response.headers) });
});

const tokenOf = (headers: Headers.Headers) =>
  Option.getOrUndefined(Headers.get(headers, "authorization"))?.replace(/^Bearer /i, "");

export const gateHandler = (
  client: HttpClient.HttpClient,
  registrationFor: (token: string | undefined) => Effect.Effect<GateRegistration | undefined>,
) =>
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    if (request.method !== "POST")
      return HttpServerResponse.empty({ status: 405, headers: { allow: "POST" } });
    const registration = yield* registrationFor(tokenOf(request.headers));
    if (!registration) return HttpServerResponse.empty({ status: 401 });
    const message = decodeGateMessage(yield* request.text);
    if (Option.isNone(message))
      return rpcError(undefined, -32700, "The Tool gate could not parse the request");
    const refusal = refusals.find(({ refuses }) => refuses(message.value, registration.tools));
    if (refusal) return rpcError(message.value.id, refusal.code, refusal.reason);
    return yield* forward(client, registration, message.value, request.headers).pipe(
      Effect.timeout(vendorCallDeadline),
    );
  }).pipe(
    Effect.catch((error) =>
      Effect.logWarning("The Tool gate could not forward a request", error).pipe(
        Effect.as(HttpServerResponse.text("The Tool gate could not reach the MCP server", { status: 502 })),
      ),
    ),
  );
