import { ConnectionFailure } from "@cogwork/contracts";
import { type CredentialStore, Notion } from "@cogwork/engine";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import type { ChildProcessSpawner } from "effect/process/ChildProcessSpawner";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { BrowserOpener, browserOpenerLayer } from "./login";
import * as McpOAuth from "./mcp-oauth-login";

export interface NotionLoginConfig {
  readonly endpoint: string;
  readonly redirectPort: number;
}

const loginName = "Notion";
const identityDeadline = "30 seconds";

const failure = (message: string) =>
  new ConnectionFailure({ operation: "login Notion", connectionId: null, message });

const NotionSelf = Schema.Struct({
  workspace: Schema.Struct({ id: Schema.NonEmptyString }),
  user: Schema.Struct({
    id: Schema.NonEmptyString,
    name: Schema.NonEmptyString,
    email: Schema.optional(Schema.NonEmptyString),
  }),
});

const GetSelfResult = Schema.Struct({
  content: Schema.TupleWithRest(
    Schema.Tuple([Schema.Struct({ type: Schema.Literal("text"), text: Schema.fromJsonString(NotionSelf) })]),
    [Schema.Unknown],
  ),
});

const decodeGetSelfResult = Schema.decodeUnknownEffect(GetSelfResult);

const getSelf = (
  endpoint: string,
  accessToken: Redacted.Redacted<string>,
  fetchFn: typeof globalThis.fetch,
) =>
  Effect.acquireUseRelease(
    Effect.sync(() => new Client({ name: "cogwork", version: "0.0.1" })),
    (client) =>
      Effect.tryPromise({
        try: () =>
          client
            .connect(
              new StreamableHTTPClientTransport(new URL(endpoint), {
                requestInit: { headers: { authorization: `Bearer ${Redacted.value(accessToken)}` } },
                fetch: fetchFn,
              }),
            )
            .then(() => client.callTool({ name: "notion-get-self", arguments: {} })),
        catch: () => failure("Notion did not accept the new grant"),
      }),
    (client) => Effect.promise(() => client.close()),
  ).pipe(
    Effect.timeoutOrElse({
      duration: identityDeadline,
      orElse: () => Effect.fail(failure(`Notion did not report the account within ${identityDeadline}`)),
    }),
    Effect.flatMap((result) =>
      decodeGetSelfResult(result).pipe(
        Effect.mapError(() => failure("Notion did not report the connected workspace and person")),
      ),
    ),
    Effect.map((result) => result.content[0].text),
  );

type OAuthGrant = Effect.Success<ReturnType<typeof McpOAuth.login>>;

export const notionGrant = Effect.fn("notion.grant")(function* (endpoint: string, grant: OAuthGrant) {
  const self = yield* getSelf(endpoint, grant.token.accessToken, yield* FetchHttpClient.Fetch);
  return {
    credential: {
      issueTracker: "notion",
      organization: self.workspace.id,
      actorUserId: self.user.id,
      oauthClientId: grant.clientId,
      oauthTokenEndpoint: grant.tokenEndpoint,
      oauthResource: grant.resource,
      token: grant.token,
    },
    person: { id: self.user.id, name: self.user.name, email: self.user.email ?? null },
  } satisfies Notion.NotionGrant;
});

const makeLogin = (config: NotionLoginConfig) =>
  McpOAuth.login({ ...config, clientName: "Cogwork", scopes: [], loginName }).pipe(
    Effect.mapError((error) => failure(error.message)),
    Effect.flatMap((grant) => notionGrant(config.endpoint, grant)),
    Effect.withSpan("notion.login"),
  );

export const makeTokenRefresh = (client: HttpClient.HttpClient): CredentialStore.TokenRefresh => {
  const refresh = McpOAuth.makeTokenRefresh(client, loginName);
  return (request) => refresh(request).pipe(Effect.withSpan("notion.oauth.tokenRefresh"));
};

export const tokenRefresh = Effect.map(HttpClient.HttpClient, makeTokenRefresh);

export const notionLoginLayer = (
  config: NotionLoginConfig = { endpoint: "https://mcp.notion.com/mcp", redirectPort: 63_340 },
  openerLayer: Layer.Layer<BrowserOpener, never, ChildProcessSpawner> = browserOpenerLayer,
) =>
  Layer.effect(
    Notion.NotionLogin,
    Effect.gen(function* () {
      const opener = yield* BrowserOpener;
      const random = yield* SecureRandom.SecureRandom;
      const fetchFn = yield* FetchHttpClient.Fetch;
      return {
        login: makeLogin(config).pipe(
          Effect.provideService(BrowserOpener, opener),
          Effect.provideService(SecureRandom.SecureRandom, random),
          Effect.provideService(FetchHttpClient.Fetch, fetchFn),
        ),
      };
    }),
  ).pipe(Layer.provide(openerLayer));
