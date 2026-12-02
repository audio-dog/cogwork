import { assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import { TestClock } from "effect/testing";

import type { CredentialAccount } from "../credential-store";
import { make } from "./client-credentials";

const secretEnv = "LINEAR_CLIENT_SECRET";

const account: CredentialAccount = {
  key: "AUD",
  issueTracker: "linear",
  organization: null,
  tokenEnv: "LINEAR_API_KEY",
  clientCredentials: { clientId: "client-1", secretEnv },
  oauthClientId: null,
};

const browserOnly: CredentialAccount = { ...account, clientCredentials: null };

const lifetimeSeconds = 2_592_000;

const tokenBody = (accessToken: string) => ({
  access_token: accessToken,
  token_type: "Bearer",
  expires_in: lifetimeSeconds,
  scope: "read,write",
});

interface StubResponse {
  readonly status?: number;
  readonly body: unknown;
}

interface Call {
  readonly url: string;
  readonly params: Record<string, string>;
}

class TokenEndpoint extends Context.Service<TokenEndpoint, { readonly calls: ReadonlyArray<Call> }>()(
  "@cogwork/engine/linear/client-credentials.test/TokenEndpoint",
) {}

const stubTokenEndpoint = (responses: ReadonlyArray<StubResponse>) => {
  const calls: Array<Call> = [];
  const respond = (input: RequestInfo | URL, encoded: string) => {
    const { status = 200, body } = responses[Math.min(calls.length, responses.length - 1)] ?? { body: {} };
    calls.push({
      url: input instanceof Request ? input.url : String(input),
      params: Object.fromEntries(new URLSearchParams(encoded)),
    });
    return Response.json(body, { status });
  };
  const fetch: typeof globalThis.fetch = (input, init) =>
    new Response(init?.body).text().then((encoded) => respond(input, encoded));
  return { fetch, calls };
};

const grantEnvironment = (
  fetch: typeof globalThis.fetch,
  env: Record<string, string> = { [secretEnv]: "s3cret" },
) =>
  Layer.mergeAll(
    FetchHttpClient.layer,
    Layer.succeed(FetchHttpClient.Fetch, fetch),
    ConfigProvider.layer(ConfigProvider.fromEnv({ env })),
  );

const granting = (responses: ReadonlyArray<StubResponse>, env?: Record<string, string>) => {
  const endpoint = stubTokenEndpoint(responses);
  return Layer.merge(grantEnvironment(endpoint.fetch, env), Layer.succeed(TokenEndpoint, endpoint));
};

const hangingFetch = (onAbort: () => void) => (_input: RequestInfo | URL, init?: RequestInit) => {
  init?.signal?.addEventListener("abort", onAbort);
  return Promise.withResolvers<Response>().promise;
};

class AbortListener extends Context.Service<AbortListener, Mock<() => void>>()(
  "@cogwork/engine/linear/client-credentials.test/AbortListener",
) {}

const hangingTokenEndpoint = Layer.provideMerge(
  Layer.unwrap(Effect.map(AbortListener, (onAbort) => grantEnvironment(hangingFetch(onAbort)))),
  Layer.sync(AbortListener, () => vi.fn<() => void>()),
);

const ok = (accessToken: string) => ({ body: tokenBody(accessToken) });

describe("linear client credentials", () => {
  it.effect("mints an app token from the client id and the secret in the env var", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      const token = yield* grant.token(account);
      assert.strictEqual(token && Redacted.value(token), "app-token");
      assert.strictEqual(calls[0]?.url, "https://api.linear.app/oauth/token");
      assert.deepStrictEqual(calls[0]?.params, {
        grant_type: "client_credentials",
        client_id: "client-1",
        client_secret: "s3cret",
        scope: "read,write,app:assignable,app:mentionable",
      });
    }).pipe(Effect.provide(granting([ok("app-token")]))),
  );

  it.effect("reuses the minted token instead of asking Linear again", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      yield* grant.token(account);
      yield* grant.token(account);
      assert.strictEqual(calls.length, 1);
    }).pipe(Effect.provide(granting([ok("app-token")]))),
  );

  it.effect("mints a replacement once the token it holds is forgotten", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      yield* grant.token(account);
      yield* grant.forget(account);
      const token = yield* grant.token(account);
      assert.strictEqual(token && Redacted.value(token), "second-token");
      assert.strictEqual(calls.length, 2);
    }).pipe(Effect.provide(granting([ok("first-token"), ok("second-token")]))),
  );

  it.effect("mints a replacement once the token's lifetime has run out", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      yield* grant.token(account);
      yield* TestClock.adjust(`${lifetimeSeconds - 3_600} seconds`);
      yield* grant.token(account);
      assert.strictEqual(calls.length, 1);
      yield* TestClock.adjust("2 hours");
      const token = yield* grant.token(account);
      assert.strictEqual(token && Redacted.value(token), "second-token");
    }).pipe(Effect.provide(granting([ok("first-token"), ok("second-token")]))),
  );

  it.effect("stays out of the way of an account that never asked for client credentials", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      assert.strictEqual(yield* grant.token(browserOnly), null);
      yield* grant.forget(browserOnly);
      assert.strictEqual(calls.length, 0);
    }).pipe(Effect.provide(granting([ok("app-token")]))),
  );

  it.effect("names the env var it needs when the secret is missing", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      const error = yield* Effect.flip(grant.token(account));
      assert.strictEqual(error.account, "AUD");
      assert.include(error.message, secretEnv);
      assert.strictEqual(calls.length, 0);
    }).pipe(Effect.provide(granting([ok("app-token")], {}))),
  );

  it.effect("treats a whitespace-only secret as missing", () =>
    Effect.gen(function* () {
      const grant = yield* make();
      const error = yield* Effect.flip(grant.token(account));
      assert.include(error.message, secretEnv);
    }).pipe(Effect.provide(granting([ok("app-token")], { [secretEnv]: "   " }))),
  );

  it.effect("reports a rejected grant without echoing the secret", () =>
    Effect.gen(function* () {
      const grant = yield* make();
      const error = yield* Effect.flip(grant.token(account));
      assert.include(error.message, "rejected");
      assert.notInclude(error.message, "s3cret");
    }).pipe(
      Effect.provide(
        granting([
          { status: 400, body: { error: "Error", error_description: "client_secret s3cret is invalid" } },
        ]),
      ),
    ),
  );

  it.effect("fails a hanging mint at the token endpoint deadline", () =>
    Effect.gen(function* () {
      const grant = yield* make();
      const requestFiber = yield* grant.token(account).pipe(Effect.flip, Effect.forkChild);
      yield* TestClock.adjust("1 minute");
      const error = yield* Fiber.join(requestFiber);
      assert.strictEqual(error.account, "AUD");
      assert.include(error.message, "timed out");
      assert.strictEqual((yield* AbortListener).mock.calls.length, 1);
    }).pipe(Effect.provide(hangingTokenEndpoint)),
  );

  it.effect("reports a token response it cannot read", () =>
    Effect.gen(function* () {
      const grant = yield* make();
      const error = yield* Effect.flip(grant.token(account));
      assert.include(error.message, "unreadable");
    }).pipe(Effect.provide(granting([{ body: { access_token: "" } }]))),
  );

  it.effect("retries a rejected grant on the next call rather than caching the failure", () =>
    Effect.gen(function* () {
      const { calls } = yield* TokenEndpoint;
      const grant = yield* make();
      yield* Effect.flip(grant.token(account));
      const token = yield* grant.token(account);
      assert.strictEqual(token && Redacted.value(token), "app-token");
      assert.strictEqual(calls.length, 2);
    }).pipe(Effect.provide(granting([{ status: 500, body: {} }, ok("app-token")]))),
  );
});
