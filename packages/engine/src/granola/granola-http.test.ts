import { assert, describe, it } from "@effect/vitest";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Redacted from "effect/Redacted";

import { granolaHttpOf } from "./granola-http";

const credential = { source: "stored-oauth" as const, token: Redacted.make("token"), identity: null };

describe("Granola HTTP", () => {
  it.effect("reports a fractional Retry-After as the default cooldown", () =>
    Effect.gen(function* () {
      const http = HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response(null, { status: 429, headers: { "retry-after": "0.0005" } }),
          ),
        ),
      );

      const failure = yield* granolaHttpOf(http)
        .execute(credential, HttpClientRequest.get("https://granola.test/notes"))
        .pipe(Effect.asVoid, Effect.flip);

      assert.strictEqual(failure.reason, "rate-limited");
      assert.strictEqual(failure.retryAfterMillis, 60_000);
    }),
  );
});
