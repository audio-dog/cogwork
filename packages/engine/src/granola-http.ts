import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import type { Credential } from "./credential-store";
import { readJsonEventStream } from "./json-event-stream";

const responseByteLimit = 16 * 1024 * 1024;
const requestDeadline = "10 seconds";

export class GranolaHttpFailure extends Schema.TaggedError<
  GranolaHttpFailure,
  { readonly brand: unique symbol }
>()("GranolaHttpFailure", {
  reason: Schema.Literals(["auth", "unavailable", "rate-limited", "decode"]),
  retryAfterMillis: Schema.NullOr(Schema.Natural),
  message: Schema.String,
}) {}

const failure = (
  reason: GranolaHttpFailure["reason"],
  message: string,
  retryAfterMillis: number | null = null,
) => new GranolaHttpFailure({ reason, retryAfterMillis, message });

const retryAfterMillis = (response: HttpClientResponse.HttpClientResponse) => {
  const seconds = Number(response.headers["retry-after"]);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds * 1_000 : null;
};

const responseFailures = [
  {
    matches: (response: HttpClientResponse.HttpClientResponse) =>
      response.status === 401 || response.status === 403,
    make: (response: HttpClientResponse.HttpClientResponse, label: string) =>
      failure("auth", `${label} returned ${response.status}`),
  },
  {
    matches: (response: HttpClientResponse.HttpClientResponse) => response.status === 429,
    make: (response: HttpClientResponse.HttpClientResponse, label: string) =>
      failure("rate-limited", `${label} rate limited the request`, retryAfterMillis(response)),
  },
  {
    matches: (response: HttpClientResponse.HttpClientResponse) =>
      response.status < 200 || response.status >= 300,
    make: (response: HttpClientResponse.HttpClientResponse, label: string) =>
      failure("unavailable", `${label} returned ${response.status}`),
  },
] satisfies ReadonlyArray<{
  readonly matches: (response: HttpClientResponse.HttpClientResponse) => boolean;
  readonly make: (response: HttpClientResponse.HttpClientResponse, label: string) => GranolaHttpFailure;
}>;

const readResponse = Effect.fn("GranolaHttp.readResponse")(function* (
  response: HttpClientResponse.HttpClientResponse,
  label: string,
) {
  const responseFailure = responseFailures.find(({ matches }) => matches(response));
  if (responseFailure) return yield* responseFailure.make(response, label);
  return yield* readJsonEventStream(response, `${label} response`, responseByteLimit).pipe(
    Effect.mapError((error) => failure("decode", error.message)),
  );
});

const makeMcpHttp = (client: HttpClient.HttpClient) => ({
  execute: (credential: Credential, request: HttpClientRequest.HttpClientRequest, label: string) =>
    client
      .execute(
        request.pipe(
          HttpClientRequest.setHeader("authorization", `Bearer ${Redacted.value(credential.token)}`),
          HttpClientRequest.setHeader("accept", "application/json, text/event-stream"),
        ),
      )
      .pipe(
        Effect.mapError(() => failure("unavailable", `${label} could not be reached`)),
        Effect.flatMap((response) => readResponse(response, label)),
        Effect.timeoutOrElse({
          duration: requestDeadline,
          orElse: () => failure("unavailable", `${label} did not respond within ${requestDeadline}`),
        }),
      ),
});

export const makeGranolaHttp = (client: HttpClient.HttpClient) => {
  const mcp = makeMcpHttp(client);
  return {
    execute: (credential: Credential, request: HttpClientRequest.HttpClientRequest) =>
      mcp.execute(credential, request, "Granola"),
  };
};

export class McpHttp extends Context.Service<McpHttp, ReturnType<typeof makeMcpHttp>>()(
  "@cogwork/engine/granola-http/McpHttp",
) {}

export const layer = Layer.effect(McpHttp, Effect.map(HttpClient.HttpClient, makeMcpHttp));
