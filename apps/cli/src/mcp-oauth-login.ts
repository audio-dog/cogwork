import { CredentialStore } from "@cogwork/engine";
import {
  auth,
  type OAuthClientProvider,
  type OAuthDiscoveryState,
} from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import * as Clock from "effect/Clock";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Base64Url from "effect/encoding/Base64Url";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import type * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { awaitLoopbackAuthorization } from "./login";
import { oauthCallbackServerLayer } from "./node-http";

const oauthRequestDeadline = "30 seconds";

export class McpOAuthLoginError extends Data.TaggedError("McpOAuthLoginError")<{
  readonly message: string;
}> {}

export interface McpOAuthLoginConfig {
  readonly endpoint: string;
  readonly redirectPort: number;
  readonly clientName: string;
  readonly scopes: ReadonlyArray<string>;
  readonly loginName: string;
}

interface McpOAuthSession {
  client?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
  verifier?: string;
  authorizationUrl?: URL;
  discovery?: OAuthDiscoveryState;
}

const failure = (message: string) => new McpOAuthLoginError({ message });

const redirectUri = (port: number) => `http://127.0.0.1:${port}/oauth/callback`;

const storedToken = (
  tokens: Pick<OAuthTokens, "access_token" | "refresh_token" | "expires_in" | "scope">,
  now: number,
): CredentialStore.StoredToken => ({
  accessToken: Redacted.make(tokens.access_token),
  refreshToken: tokens.refresh_token ? Redacted.make(tokens.refresh_token) : null,
  expiresAtMillis: now + (tokens.expires_in ?? 3600) * 1000,
  scopes: tokens.scope?.split(" ").filter(Boolean) ?? [],
});

const runAuth = (
  fetchFn: typeof globalThis.fetch,
  provider: OAuthClientProvider,
  config: McpOAuthLoginConfig,
  authorizationCode?: string,
) =>
  Effect.tryPromise({
    try: (signal) =>
      auth(provider, {
        serverUrl: config.endpoint,
        authorizationCode,
        scope: config.scopes.join(" ") || undefined,
        fetchFn: (input, init) => fetchFn(input, { ...init, signal }),
      }),
    catch: (error) => failure(error instanceof Error ? error.message : String(error)),
  }).pipe(
    Effect.timeoutOrElse({
      duration: oauthRequestDeadline,
      orElse: () =>
        Effect.fail(failure(`${config.loginName} OAuth request timed out after ${oauthRequestDeadline}.`)),
    }),
  );

const browserAuthorizationCode = (
  config: McpOAuthLoginConfig,
  authorizationUrl: URL,
  expectedState: string,
) =>
  awaitLoopbackAuthorization({ authorizationUrl, expectedState, loginName: config.loginName }).pipe(
    Effect.mapError((error) => failure(error.message)),
    Effect.provide(oauthCallbackServerLayer({ host: "127.0.0.1", port: config.redirectPort })),
    Effect.scoped,
    Effect.catchTag("ServeError", () =>
      Effect.fail(
        failure(
          `Could not start the ${config.loginName} callback server on 127.0.0.1:${config.redirectPort}.`,
        ),
      ),
    ),
  );

export const login = Effect.fn("mcp-oauth.login")(function* (config: McpOAuthLoginConfig) {
  const random = yield* SecureRandom.SecureRandom;
  const fetchFn = yield* FetchHttpClient.Fetch;
  const state = Base64Url.encode(yield* random.randomBytes(16));
  const callback = redirectUri(config.redirectPort);
  const session: McpOAuthSession = {};
  const provider: OAuthClientProvider = {
    redirectUrl: callback,
    clientMetadata: {
      client_name: config.clientName,
      redirect_uris: [callback],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    },
    state: () => state,
    clientInformation: () => session.client,
    saveClientInformation: (client) => {
      session.client = client;
    },
    tokens: () => session.tokens,
    saveTokens: (tokens) => {
      session.tokens = tokens;
    },
    redirectToAuthorization: (url) => {
      session.authorizationUrl = url;
    },
    saveCodeVerifier: (verifier) => {
      session.verifier = verifier;
    },
    codeVerifier: () => session.verifier ?? "",
    discoveryState: () => session.discovery,
    saveDiscoveryState: (discovery) => {
      session.discovery = discovery;
    },
  };
  const first = yield* runAuth(fetchFn, provider, config);
  if (first !== "REDIRECT" || !session.authorizationUrl) {
    return yield* failure(`${config.loginName} did not start browser authorization.`);
  }
  const code = yield* browserAuthorizationCode(config, session.authorizationUrl, state);
  const completed = yield* runAuth(fetchFn, provider, config, code);
  if (completed !== "AUTHORIZED" || !session.tokens || !session.client) {
    return yield* failure(`${config.loginName} did not complete authorization.`);
  }
  const tokenEndpoint = session.discovery?.authorizationServerMetadata?.token_endpoint;
  if (!tokenEndpoint) return yield* failure(`${config.loginName} did not report an OAuth token endpoint.`);
  const now = yield* Clock.currentTimeMillis;
  return {
    clientId: session.client.client_id,
    tokenEndpoint,
    resource: session.discovery?.resourceMetadata?.resource ?? config.endpoint,
    token: storedToken(session.tokens, now),
    idToken: session.tokens.id_token,
  };
});

export type Grant = Effect.Success<ReturnType<typeof login>>;

const RefreshResponse = Schema.Struct({
  access_token: Schema.NonEmptyString,
  refresh_token: Schema.optional(Schema.NonEmptyString),
  expires_in: Schema.optional(Schema.Finite.check(Schema.isGreaterThan(0))),
  scope: Schema.optional(Schema.String),
});

const decodeRefreshResponse = Schema.decodeUnknownEffect(RefreshResponse);

export const makeTokenRefresh = (
  client: HttpClient.HttpClient,
  loginName: string,
): CredentialStore.TokenRefresh => {
  const refreshFailure = (account: string, detail: string) =>
    new CredentialStore.CredentialError({
      account,
      message: `${loginName} token refresh failed: ${detail}`,
      retryable: false,
    });
  return Effect.fn("mcp-oauth.tokenRefresh")(function* (request) {
    if (!request.tokenEndpoint) {
      return yield* refreshFailure(request.account, "the stored grant has no token endpoint");
    }
    const refreshParams = {
      grant_type: "refresh_token",
      client_id: request.clientId,
      refresh_token: Redacted.value(request.refreshToken),
    };
    const response = yield* client
      .execute(
        HttpClientRequest.post(request.tokenEndpoint).pipe(
          HttpClientRequest.setHeader("accept", "application/json"),
          HttpClientRequest.bodyUrlParams(
            request.resource ? { ...refreshParams, resource: request.resource } : refreshParams,
          ),
        ),
      )
      .pipe(
        Effect.mapError(() => refreshFailure(request.account, "the token endpoint could not be reached")),
        Effect.timeoutOrElse({
          duration: oauthRequestDeadline,
          orElse: () =>
            Effect.fail(
              refreshFailure(request.account, `the token endpoint timed out after ${oauthRequestDeadline}`),
            ),
        }),
      );
    if (response.status !== 200) {
      return yield* refreshFailure(request.account, `the token endpoint returned ${response.status}`);
    }
    const body = yield* response.json.pipe(
      Effect.mapError(() =>
        refreshFailure(request.account, "the token endpoint returned an unreadable body"),
      ),
    );
    const tokens = yield* decodeRefreshResponse(body).pipe(
      Effect.mapError(() =>
        refreshFailure(request.account, "the token endpoint returned an unexpected payload"),
      ),
    );
    const now = yield* Clock.currentTimeMillis;
    return storedToken(tokens, now);
  });
};
