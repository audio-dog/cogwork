import * as Effect from "effect/Effect";
import * as Headers from "effect/http/Headers";
import type * as HttpClient from "effect/http/HttpClient";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Option from "effect/Option";
import type * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { type GateMessage, replyTexts, vendorRequest } from "./tool-gate-http";

export class McpServerUnready extends Schema.TaggedError<
  McpServerUnready,
  { readonly brand: unique symbol }
>()("McpServerUnready", { message: Schema.String }) {}

const probeDeadline = "10 seconds";

const unready = (message: string) => new McpServerUnready({ message });

const initialize = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "cogwork", version: "0.0.1" },
  },
} satisfies GateMessage;

const initialized = { jsonrpc: "2.0", method: "notifications/initialized" } satisfies GateMessage;

const listTools = { jsonrpc: "2.0", id: 2, method: "tools/list" } satisfies GateMessage;

const answersInitialize = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({ id: Schema.Literal(1), result: Schema.Struct({ protocolVersion: Schema.String }) }),
  ),
);

const answersToolList = Schema.decodeUnknownOption(
  Schema.fromJsonString(
    Schema.Struct({ id: Schema.Literal(2), result: Schema.Struct({ tools: Schema.Array(Schema.Unknown) }) }),
  ),
);

const requireReply =
  (method: string, answers: (text: string) => Option.Option<unknown>) =>
  (response: HttpClientResponse.HttpClientResponse) =>
    replyTexts(response).pipe(
      Stream.filter((text) => Option.isSome(answers(text))),
      Stream.runHead,
      Effect.mapError(() => unready(`the ${method} reply could not be read`)),
      Effect.filterOrFail(Option.isSome, () => unready(`${method} sent no valid reply`)),
    );

export const verifyMcpServer = Effect.fn("McpServer.verify")(
  function* (client: HttpClient.HttpClient, endpoint: string, bearer: Redacted.Redacted<string> | null) {
    const post = (message: GateMessage, headers: Headers.Headers) =>
      client.execute(vendorRequest(endpoint, message, headers, bearer)).pipe(
        Effect.mapError(() => unready(`${message.method} could not reach the server`)),
        Effect.filterOrFail(
          (response) => response.status < 300,
          (response) => unready(`${message.method} returned HTTP ${response.status}`),
        ),
      );
    const session = yield* post(initialize, Headers.empty);
    yield* requireReply("initialize", answersInitialize)(session);
    yield* post(initialized, session.headers);
    yield* post(listTools, session.headers).pipe(Effect.flatMap(requireReply("tools/list", answersToolList)));
  },
  Effect.timeoutOrElse({
    duration: probeDeadline,
    orElse: () => unready(`the server did not answer within ${probeDeadline}`),
  }),
);
