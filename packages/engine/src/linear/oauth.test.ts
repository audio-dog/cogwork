import { afterEach, assert, describe, it, type Mock, vi } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";
import { TestClock } from "effect/testing";

import {
  authorizeUrl,
  clientCredentialsRequest,
  codeChallenge,
  decodeTokenResponse,
  discoverIdentity,
  exchangeToken,
  makePkce,
  makeState,
  makeTokenRefresh,
  redirectUri,
  storedTokenFrom,
  tokenExchangeRequest,
} from "./oauth";

const cryptoLayer = Layer.mergeAll(
  Layer.succeed(
    SecureRandom.SecureRandom,
    SecureRandom.make((size) => Uint8Array.from({ length: size }, (_, index) => index)),
  ),
  Digest.layerWebCrypto,
);

const withCrypto = <A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.provide(effect, cryptoLayer);

const tokenBody = {
  access_token: "linear-access-token",
  token_type: "Bearer",
  expires_in: 86_399,
  scope: "read write",
  refresh_token: "linear-refresh-token",
};

interface StubResponse {
  readonly status?: number;
  readonly body: unknown;
}

const decodeGraphqlDocument = Schema.decodeUnknownOption(
  Schema.fromJsonString(Schema.Struct({ query: Schema.optionalKey(Schema.String) })),
);

const bodyText = (init: RequestInit | undefined) => new Response(init?.body).text();

const documentOf = (init: RequestInit | undefined) =>
  bodyText(init).then((body) => Option.getOrThrow(decodeGraphqlDocument(body)).query ?? "");

const jsonResponse = ({ status = 200, body }: StubResponse) => Response.json(body, { status });

interface SentRequest {
  readonly url: string;
  readonly body: string;
}

class TokenEndpoint extends Context.Service<TokenEndpoint, { readonly sent: ReadonlyArray<SentRequest> }>()(
  "@cogwork/engine/linear/oauth.test/TokenEndpoint",
) {}

class AbortListener extends Context.Service<AbortListener, Mock<() => void>>()(
  "@cogwork/engine/linear/oauth.test/AbortListener",
) {}

// The Fetch reference resolves `globalThis.fetch` once and keeps it, so a stubbed global would leak
// the first test's routing into every later one; the reference has to carry the stub instead.
const tokenEndpoint = (route: () => StubResponse) => {
  const sent: Array<SentRequest> = [];
  const respond = (input: RequestInfo | URL, body: string) => {
    sent.push({ url: input instanceof Request ? input.url : String(input), body });
    return jsonResponse(route());
  };
  const fetch: typeof globalThis.fetch = (input, init) => bodyText(init).then((body) => respond(input, body));
  return Layer.mergeAll(
    FetchHttpClient.layer,
    Layer.succeed(FetchHttpClient.Fetch, fetch),
    Layer.succeed(TokenEndpoint, { sent }),
  );
};

const lastSentParams = (sent: ReadonlyArray<SentRequest>) =>
  Object.fromEntries(new URLSearchParams(sent.at(-1)?.body ?? ""));

const hangingFetch = (onAbort: () => void) => (_input: RequestInfo | URL, init?: RequestInit) => {
  init?.signal?.addEventListener("abort", onAbort);
  return Promise.withResolvers<Response>().promise;
};

const hangingTokenEndpoint = Layer.provideMerge(
  Layer.unwrap(
    Effect.map(AbortListener, (onAbort) =>
      Layer.merge(FetchHttpClient.layer, Layer.succeed(FetchHttpClient.Fetch, hangingFetch(onAbort))),
    ),
  ),
  Layer.sync(AbortListener, () => vi.fn<() => void>()),
);

const stubLinear = (route: (document: string) => StubResponse) => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof globalThis.fetch>((_input, init) =>
      documentOf(init).then((document) => jsonResponse(route(document))),
    ),
  );
};

describe("linear oauth helpers", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.effect("derives the RFC 7636 code challenge from a verifier", () =>
    Effect.gen(function* () {
      const challenge = yield* codeChallenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk");
      assert.strictEqual(challenge, "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    }).pipe(withCrypto),
  );

  it.effect("generates an unpadded 43-character verifier and its challenge", () =>
    Effect.gen(function* () {
      const pkce = yield* makePkce();
      assert.strictEqual(pkce.verifier.length, 43);
      assert.notMatch(pkce.verifier, /[+/=]/);
      assert.strictEqual(pkce.challenge, yield* codeChallenge(pkce.verifier));
    }).pipe(withCrypto),
  );

  it.effect("builds an authorize url carrying the PKCE challenge and state", () =>
    Effect.gen(function* () {
      const state = yield* makeState();
      assert.strictEqual(state.length, 22);
      const url = new URL(
        authorizeUrl({
          clientId: "client-1",
          redirectUri: redirectUri(39_517),
          state,
          challenge: "challenge-1",
          scopes: ["read", "write"],
        }),
      );
      assert.strictEqual(url.origin + url.pathname, "https://linear.app/oauth/authorize");
      assert.deepStrictEqual(Object.fromEntries(url.searchParams), {
        response_type: "code",
        client_id: "client-1",
        redirect_uri: "http://localhost:39517/oauth/callback",
        scope: "read,write",
        state,
        code_challenge: "challenge-1",
        code_challenge_method: "S256",
        actor: "app",
        prompt: "consent",
      });
    }).pipe(withCrypto),
  );

  it("builds a form-encoded token exchange request without a client secret", () => {
    const exchange = tokenExchangeRequest({
      clientId: "client-1",
      redirectUri: redirectUri(39_517),
      code: "auth-code",
      verifier: "verifier-1",
    });
    assert.strictEqual(exchange.url, "https://api.linear.app/oauth/token");
    assert.strictEqual(exchange.method, "POST");
    assert.strictEqual(exchange.headers["content-type"], "application/x-www-form-urlencoded");
    assert.deepStrictEqual(Object.fromEntries(new URLSearchParams(exchange.body)), {
      grant_type: "authorization_code",
      client_id: "client-1",
      redirect_uri: "http://localhost:39517/oauth/callback",
      code: "auth-code",
      code_verifier: "verifier-1",
    });
  });

  const refresh = (refreshToken: string) =>
    Effect.flatMap(HttpClient.HttpClient, (client) =>
      makeTokenRefresh(client)({
        account: "AUD",
        issueTracker: "linear",
        clientId: "client-1",
        refreshToken: Redacted.make(refreshToken),
      }),
    );

  it.effect("exchanges a refresh token for a rotated pair", () =>
    Effect.gen(function* () {
      const { sent } = yield* TokenEndpoint;
      const token = yield* refresh("refresh-1");
      assert.deepStrictEqual(lastSentParams(sent), {
        grant_type: "refresh_token",
        client_id: "client-1",
        refresh_token: "refresh-1",
      });
      assert.strictEqual(Redacted.value(token.accessToken), "linear-access-token");
      assert.strictEqual(token.refreshToken && Redacted.value(token.refreshToken), "linear-refresh-token");
    }).pipe(Effect.provide(tokenEndpoint(() => ({ body: tokenBody })))),
  );

  it.effect("reports a rejected refresh without quoting the refresh token", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(refresh("super-secret-refresh"));
      assert.strictEqual(error.account, "AUD");
      assert.include(error.message, "400");
      assert.notInclude(error.message, "super-secret-refresh");
    }).pipe(Effect.provide(tokenEndpoint(() => ({ status: 400, body: { error: "invalid_grant" } })))),
  );

  it.effect("fails a hanging refresh at the token endpoint deadline", () =>
    Effect.gen(function* () {
      const requestFiber = yield* refresh("refresh-1").pipe(Effect.flip, Effect.forkChild);
      yield* TestClock.adjust("1 minute");
      const error = yield* Fiber.join(requestFiber);
      assert.strictEqual(error.account, "AUD");
      assert.include(error.message, "timed out");
      assert.strictEqual((yield* AbortListener).mock.calls.length, 1);
    }).pipe(Effect.provide(hangingTokenEndpoint)),
  );

  it.effect("rejects a token response the schema does not accept", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(refresh("refresh-1"));
      assert.include(error.message, "unexpected payload");
    }).pipe(Effect.provide(tokenEndpoint(() => ({ body: { token_type: "Bearer" } })))),
  );

  it("builds a form-encoded client-credentials request carrying the secret", () => {
    const grant = clientCredentialsRequest({
      clientId: "client-1",
      clientSecret: Redacted.make("s3cret"),
      scopes: ["read", "write"],
    });
    assert.strictEqual(grant.url, "https://api.linear.app/oauth/token");
    assert.strictEqual(grant.method, "POST");
    assert.deepStrictEqual(Object.fromEntries(new URLSearchParams(grant.body)), {
      grant_type: "client_credentials",
      client_id: "client-1",
      client_secret: "s3cret",
      scope: "read,write",
    });
  });

  it.effect("decodes a token response and converts it to a stored token", () =>
    Effect.gen(function* () {
      const response = yield* decodeTokenResponse(tokenBody);
      const token = storedTokenFrom(response, 1_000);
      assert.strictEqual(Redacted.value(token.accessToken), "linear-access-token");
      assert.strictEqual(token.refreshToken && Redacted.value(token.refreshToken), "linear-refresh-token");
      assert.strictEqual(token.expiresAtMillis, 1_000 + 86_399_000);
      assert.deepStrictEqual(token.scopes, ["read", "write"]);
    }),
  );

  it.effect("decodes the legacy array form of the scope field", () =>
    Effect.gen(function* () {
      const response = yield* decodeTokenResponse({ ...tokenBody, scope: ["read", "write"] });
      assert.deepStrictEqual(storedTokenFrom(response, 0).scopes, ["read", "write"]);
    }),
  );

  it.effect("treats a token response without a refresh token as having none", () =>
    Effect.gen(function* () {
      const { refresh_token: _omitted, ...body } = tokenBody;
      const response = yield* decodeTokenResponse(body);
      assert.strictEqual(storedTokenFrom(response, 0).refreshToken, null);
    }),
  );

  it.effect("rejects a token response missing an access token", () =>
    Effect.gen(function* () {
      const { access_token: _omitted, ...body } = tokenBody;
      yield* Effect.flip(decodeTokenResponse(body));
    }),
  );

  const exchangeParams = {
    clientId: "client-1",
    redirectUri: redirectUri(39_517),
    code: "auth-code",
    verifier: "verifier-1",
  };

  it.effect("posts the code and decodes the token pair Linear returns", () =>
    Effect.gen(function* () {
      const { sent } = yield* TokenEndpoint;
      const response = yield* exchangeToken(exchangeParams);
      assert.strictEqual(response.access_token, "linear-access-token");
      assert.strictEqual(sent[0]?.url, "https://api.linear.app/oauth/token");
      assert.include(sent[0]?.body ?? "", "code=auth-code");
    }).pipe(Effect.provide(tokenEndpoint(() => ({ body: tokenBody })))),
  );

  it.effect("reports a clear error when Linear rejects the token exchange", () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(exchangeToken(exchangeParams));
      assert.include(error.message, "HTTP 400");
    }).pipe(Effect.provide(tokenEndpoint(() => ({ status: 400, body: "denied" })))),
  );

  it.effect("fails a hanging token exchange at the token endpoint deadline", () =>
    Effect.gen(function* () {
      const requestFiber = yield* exchangeToken(exchangeParams).pipe(Effect.flip, Effect.forkChild);
      yield* TestClock.adjust("1 minute");
      const error = yield* Fiber.join(requestFiber);
      assert.include(error.message, "timed out");
      assert.strictEqual((yield* AbortListener).mock.calls.length, 1);
    }).pipe(Effect.provide(hangingTokenEndpoint)),
  );

  it.effect("discovers the organization's urlKey and the viewer's id via the SDK", () =>
    Effect.gen(function* () {
      stubLinear((document) =>
        document.includes("query viewer")
          ? { body: { data: { viewer: { id: "bot-user" } } } }
          : {
              body: {
                data: {
                  organization: {
                    id: "org-uuid",
                    name: "Acme",
                    urlKey: "acme",
                    projectStatuses: [],
                  },
                },
              },
            },
      );
      const identity = yield* discoverIdentity("access-token");
      assert.deepStrictEqual(identity, { organization: "acme", actorUserId: "bot-user" });
    }),
  );

  it.effect("fails when Linear rejects the discovery request", () =>
    Effect.gen(function* () {
      stubLinear(() => ({ status: 401, body: { errors: [{ message: "not authorized" }] } }));
      const error = yield* Effect.flip(discoverIdentity("bad-token"));
      assert.include(error.message, "identity discovery failed");
    }),
  );

  it.effect("aborts identity discovery at its deadline", () =>
    Effect.gen(function* () {
      const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.withResolvers<Response>().promise);
      vi.stubGlobal("fetch", fetch);
      const requestFiber = yield* discoverIdentity("access-token").pipe(Effect.flip, Effect.forkChild);
      yield* TestClock.adjust("1 minute");
      const error = yield* Fiber.join(requestFiber);
      const signals = fetch.mock.calls.flatMap(([, init]) => (init?.signal ? [init.signal] : []));
      assert.include(error.message, "timed out");
      assert.isAbove(signals.length, 0);
      assert.isTrue(signals.every((signal) => signal.aborted));
    }),
  );
});
