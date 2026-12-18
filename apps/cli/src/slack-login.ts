import { ConnectionFailure } from "@cogwork/contracts";
import { CredentialStore, LinearOAuth, Slack } from "@cogwork/engine";
import * as Clock from "effect/Clock";
import * as Digest from "effect/crypto/Digest";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";
import type * as HttpServer from "effect/http/HttpServer";
import type * as HttpServerError from "effect/http/HttpServerError";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import type { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { awaitLoopbackAuthorization, BrowserOpener, browserOpenerLayer } from "./login";
import { oauthCallbackServerLayer } from "./node-http";

const slackClientId = "663911259169.12446984597813";
const slackAppId = "A0CD4UYHKPX";
const slackRedirectUri = "http://localhost:39517/oauth/callback";
const slackScopes = [
  "channels:history",
  "groups:history",
  "im:history",
  "mpim:history",
  "channels:read",
  "groups:read",
  "im:read",
  "mpim:read",
  "users:read",
  "chat:write",
  "reactions:read",
  "reactions:write",
  "emoji:read",
  "search:read",
  "search:read.public",
  "search:read.private",
  "search:read.im",
  "search:read.mpim",
  "search:read.users",
] as const;

export interface SlackLoginConfig {
  readonly appId: string;
  readonly clientId: string;
  readonly authorizeEndpoint: string;
  readonly tokenEndpoint: string;
  readonly redirectUri: string;
}

const defaultConfig: SlackLoginConfig = {
  appId: slackAppId,
  clientId: slackClientId,
  authorizeEndpoint: "https://slack.com/oauth/v2_user/authorize",
  tokenEndpoint: "https://slack.com/api/oauth.v2.user.access",
  redirectUri: slackRedirectUri,
};

const requestDeadline = "30 seconds";

const failure = (message: string) =>
  new ConnectionFailure({ operation: "login Slack", connectionId: null, message });

const SlackError = Schema.Struct({ ok: Schema.Literal(false), error: Schema.String });

// Slack places a rotating user token at the top level or under authed_user, depending on the grant.
const rotatingTokenFields = {
  access_token: Schema.optional(Schema.NonEmptyString),
  refresh_token: Schema.optional(Schema.NonEmptyString),
  expires_in: Schema.optional(Schema.Finite.check(Schema.isGreaterThan(0))),
};

const TokenResponse = Schema.Struct({
  ok: Schema.Literal(true),
  scope: Schema.optional(Schema.String),
  team: Schema.Struct({ id: Schema.NonEmptyString }),
  authed_user: Schema.Struct({
    id: Schema.NonEmptyString,
    scope: Schema.optional(Schema.String),
    ...rotatingTokenFields,
  }),
  app_id: Schema.optional(Schema.NonEmptyString),
  ...rotatingTokenFields,
});

const ExchangeResponse = Schema.Union([SlackError, TokenResponse]);

interface RotatingTokens {
  readonly access_token?: string;
  readonly refresh_token?: string;
  readonly expires_in?: number;
}

const isRotatingGrant = <T extends RotatingTokens>(tokens: T): tokens is T & Required<RotatingTokens> =>
  tokens.access_token !== undefined && tokens.refresh_token !== undefined && tokens.expires_in !== undefined;

const RefreshResponse = Schema.Struct({
  ok: Schema.Literal(true),
  access_token: Schema.NonEmptyString,
  refresh_token: Schema.NonEmptyString,
  expires_in: Schema.Finite.check(Schema.isGreaterThan(0)),
  scope: Schema.optional(Schema.String),
});

const decodeExchangeResponse = Schema.decodeUnknownEffect(ExchangeResponse);
const decodeRefreshResponse = Schema.decodeUnknownEffect(RefreshResponse);

const scopesOf = (scope: string) => scope.split(/[\s,]+/).filter(Boolean);

const authorizeUrl = (config: SlackLoginConfig, state: string, challenge: string) => {
  const url = new URL(config.authorizeEndpoint);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    scope: slackScopes.join(","),
    redirect_uri: config.redirectUri,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  return url;
};

const readBody = Effect.fn("slack.oauth.readBody")(function* (
  response: HttpClientResponse.HttpClientResponse,
  operation: string,
) {
  if (response.status !== 200) return yield* failure(`${operation} returned HTTP ${response.status}`);
  return yield* response.json.pipe(
    Effect.mapError(() => failure(`${operation} returned an unreadable body`)),
  );
});

const decodePayloadObject = Schema.decodeUnknownOption(Schema.Record(Schema.String, Schema.Unknown));

const decodeGrant = Effect.fn("slack.oauth.decodeGrant")(function* (
  response: HttpClientResponse.HttpClientResponse,
) {
  const body = yield* readBody(response, "Slack token exchange");
  const fields = Option.match(decodePayloadObject(body), {
    onNone: () => "none",
    onSome: (payload) => Object.keys(payload).join(", "),
  });
  const identity = yield* decodeExchangeResponse(body).pipe(
    Effect.mapError(() =>
      failure(`Slack token exchange returned an unexpected payload with fields: ${fields}`),
    ),
  );
  if (!identity.ok) return yield* failure(`Slack token exchange failed: ${identity.error}`);
  const grant = [identity, identity.authed_user].find(isRotatingGrant);
  if (!grant) {
    return yield* failure(
      "Slack token exchange returned no refresh token; turn on token rotation for the Slack app",
    );
  }
  return { identity, grant };
});

const execute = <A, R>(effect: Effect.Effect<A, ConnectionFailure, R>, timedOut: string) =>
  effect.pipe(
    Effect.timeoutOrElse({
      duration: requestDeadline,
      orElse: () => Effect.fail(failure(`${timedOut} timed out after ${requestDeadline}`)),
    }),
  );

const exchange = Effect.fn("slack.oauth.exchange")(function* (
  client: HttpClient.HttpClient,
  config: SlackLoginConfig,
  code: string,
  verifier: string,
) {
  return yield* execute(
    client
      .execute(
        HttpClientRequest.post(config.tokenEndpoint).pipe(
          HttpClientRequest.setHeader("accept", "application/json"),
          HttpClientRequest.bodyUrlParams({
            client_id: config.clientId,
            code,
            code_verifier: verifier,
            redirect_uri: config.redirectUri,
            grant_type: "authorization_code",
          }),
        ),
      )
      .pipe(
        Effect.mapError(() => failure("Slack token exchange could not be reached")),
        Effect.flatMap(decodeGrant),
      ),
    "Slack token exchange",
  );
});

type CallbackServerLayer = Layer.Layer<HttpServer.HttpServer, HttpServerError.ServeError>;

const callbackServerLayer = (redirectUri: string): CallbackServerLayer => {
  const callback = new URL(redirectUri);
  return oauthCallbackServerLayer({ host: callback.hostname, port: Number(callback.port) });
};

const authorizationCode = (
  config: SlackLoginConfig,
  serverLayer: CallbackServerLayer,
  state: string,
  challenge: string,
) =>
  awaitLoopbackAuthorization({
    authorizationUrl: authorizeUrl(config, state, challenge),
    expectedState: state,
    loginName: "Slack",
  }).pipe(
    Effect.mapError((error) => failure(error.message)),
    Effect.provide(serverLayer),
    Effect.scoped,
    Effect.catchTag("ServeError", () =>
      Effect.fail(
        failure(`Could not start the Slack callback server on ${new URL(config.redirectUri).host}`),
      ),
    ),
  );

const makeLogin = Effect.fn("slack.login")(function* (
  config: SlackLoginConfig,
  serverLayer: CallbackServerLayer,
) {
  const pkce = yield* LinearOAuth.makePkce().pipe(
    Effect.mapError(() => failure("Could not create secure Slack PKCE values")),
  );
  const state = yield* LinearOAuth.makeState().pipe(
    Effect.mapError(() => failure("Could not create a secure Slack OAuth state")),
  );
  const code = yield* authorizationCode(config, serverLayer, state, pkce.challenge);
  const client = yield* HttpClient.HttpClient;
  const { identity, grant } = yield* exchange(client, config, code, pkce.verifier);
  const appIdMismatched = identity.app_id !== undefined && identity.app_id !== config.appId;
  if (appIdMismatched) return yield* failure("Slack returned a grant for another app");
  const grantedScope = [identity.scope, identity.authed_user.scope].find((scope) => scope !== undefined);
  const now = yield* Clock.currentTimeMillis;
  return {
    issueTracker: "slack",
    organization: identity.team.id,
    actorUserId: identity.authed_user.id,
    oauthClientId: config.clientId,
    oauthTokenEndpoint: config.tokenEndpoint,
    token: {
      accessToken: Redacted.make(grant.access_token),
      refreshToken: Redacted.make(grant.refresh_token),
      expiresAtMillis: now + grant.expires_in * 1000,
      scopes: scopesOf(grantedScope ?? ""),
    },
  } satisfies CredentialStore.StoredCredential;
});

const refreshFailure = (account: string, detail: string) =>
  new CredentialStore.CredentialError({
    account,
    message: `Slack token refresh failed: ${detail}`,
    retryable: false,
  });

const makeTokenRefresh = (client: HttpClient.HttpClient): CredentialStore.TokenRefresh =>
  Effect.fn("slack.oauth.tokenRefresh")(function* (request) {
    if (!request.tokenEndpoint) {
      return yield* refreshFailure(request.account, "the stored grant has no token endpoint");
    }
    const tokens = yield* client
      .execute(
        HttpClientRequest.post(request.tokenEndpoint).pipe(
          HttpClientRequest.setHeader("accept", "application/json"),
          HttpClientRequest.bodyUrlParams({
            grant_type: "refresh_token",
            refresh_token: Redacted.value(request.refreshToken),
            client_id: request.clientId,
          }),
        ),
      )
      .pipe(
        Effect.mapError(() => refreshFailure(request.account, "the token endpoint could not be reached")),
        Effect.flatMap((response) =>
          response.status === 200
            ? Effect.mapError(response.json, () =>
                refreshFailure(request.account, "the token endpoint returned an unreadable body"),
              )
            : Effect.fail(refreshFailure(request.account, `the token endpoint returned ${response.status}`)),
        ),
        Effect.flatMap((body) =>
          Effect.mapError(decodeRefreshResponse(body), () =>
            refreshFailure(request.account, "the token endpoint returned an unexpected payload"),
          ),
        ),
        Effect.timeoutOrElse({
          duration: requestDeadline,
          orElse: () =>
            Effect.fail(
              refreshFailure(request.account, `the token endpoint timed out after ${requestDeadline}`),
            ),
        }),
      );
    const now = yield* Clock.currentTimeMillis;
    return {
      accessToken: Redacted.make(tokens.access_token),
      refreshToken: Redacted.make(tokens.refresh_token),
      expiresAtMillis: now + tokens.expires_in * 1000,
      scopes: scopesOf(tokens.scope ?? ""),
    };
  });

export const tokenRefresh = Effect.map(HttpClient.HttpClient, makeTokenRefresh);

export const slackLoginLayer = (
  config: SlackLoginConfig = defaultConfig,
  openerLayer: Layer.Layer<BrowserOpener, never, ChildProcessSpawner> = browserOpenerLayer,
  serverLayer: CallbackServerLayer = callbackServerLayer(config.redirectUri),
) =>
  Layer.effect(
    Slack.SlackLogin,
    Effect.gen(function* () {
      const opener = yield* BrowserOpener;
      const random = yield* SecureRandom.SecureRandom;
      const digest = yield* Digest.Digest;
      const client = yield* HttpClient.HttpClient;
      return {
        login: makeLogin(config, serverLayer).pipe(
          Effect.provideService(BrowserOpener, opener),
          Effect.provideService(SecureRandom.SecureRandom, random),
          Effect.provideService(Digest.Digest, digest),
          Effect.provideService(HttpClient.HttpClient, client),
        ),
      };
    }),
  ).pipe(Layer.provide(openerLayer));
