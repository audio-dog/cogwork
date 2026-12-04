import { ConnectionFailure, TrimmedNonEmptyString } from "@cogwork/contracts";
import { type CredentialStore, Notion } from "@cogwork/engine";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Redacted from "effect/Redacted";
import * as Schema from "effect/Schema";

import { BrowserOpener, browserOpenerLayer } from "./login";
import * as McpOAuth from "./mcp-oauth-login";

const endpoint = "https://mcp.notion.com/mcp";
const redirectPort = 63_340;
const loginName = "Notion";
const identityDeadline = "30 seconds";

const failure = (message: string) =>
  new ConnectionFailure({ operation: "login Notion", connectionId: null, message });

const NotionSelf = Schema.Struct({
  workspace: Schema.Struct({ id: TrimmedNonEmptyString }),
  user: Schema.Struct({
    id: TrimmedNonEmptyString,
    name: TrimmedNonEmptyString,
    email: Schema.optional(TrimmedNonEmptyString),
  }),
});

const GetSelfResult = Schema.Struct({
  content: Schema.TupleWithRest(
    Schema.Tuple([Schema.Struct({ type: Schema.Literal("text"), text: Schema.fromJsonString(NotionSelf) })]),
    [Schema.Unknown],
  ),
});

const decodeGetSelfResult = Schema.decodeUnknownEffect(GetSelfResult);

const openMcpSession = (
  server: string,
  accessToken: Redacted.Redacted<string>,
  fetchFn: typeof globalThis.fetch,
) =>
  Effect.sync(() => ({
    client: new Client({ name: "cogwork", version: "0.0.1" }),
    transport: new StreamableHTTPClientTransport(new URL(server), {
      requestInit: { headers: { authorization: `Bearer ${Redacted.value(accessToken)}` } },
      fetch: fetchFn,
    }),
  }));

const closeSession = ({ client, transport }: Effect.Success<ReturnType<typeof openMcpSession>>) =>
  Effect.tryPromise({
    try: () => transport.terminateSession().then(() => client.close()),
    catch: () => failure("Notion session did not close"),
  }).pipe(Effect.ignore);

const getSelf = Effect.fn("notion.getSelf")(function* (
  server: string,
  accessToken: Redacted.Redacted<string>,
) {
  const fetchFn = yield* FetchHttpClient.Fetch;
  const result = yield* Effect.acquireUseRelease(
    openMcpSession(server, accessToken, fetchFn),
    ({ client, transport }) =>
      Effect.tryPromise({
        try: () =>
          client.connect(transport).then(() => client.callTool({ name: "notion-get-self", arguments: {} })),
        catch: () => failure("Notion did not accept the new grant"),
      }),
    closeSession,
  ).pipe(
    Effect.timeoutOrElse({
      duration: identityDeadline,
      orElse: () => Effect.fail(failure(`Notion did not report the account within ${identityDeadline}`)),
    }),
  );
  const decoded = yield* decodeGetSelfResult(result).pipe(
    Effect.mapError(() => failure("Notion did not report the connected workspace and person")),
  );
  return decoded.content[0].text;
});

export const notionGrant = Effect.fn("notion.grant")(function* (server: string, grant: McpOAuth.Grant) {
  const self = yield* getSelf(server, grant.token.accessToken);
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

const tracedTokenRefresh = (client: HttpClient.HttpClient): CredentialStore.TokenRefresh => {
  const refresh = McpOAuth.makeTokenRefresh(client, loginName);
  return (request) => refresh(request).pipe(Effect.withSpan("notion.oauth.tokenRefresh"));
};

export const tokenRefresh = Effect.map(HttpClient.HttpClient, tracedTokenRefresh);

export const notionLoginLayer = Layer.effect(
  Notion.NotionLogin,
  Effect.gen(function* () {
    const opener = yield* BrowserOpener;
    const random = yield* SecureRandom.SecureRandom;
    const fetchFn = yield* FetchHttpClient.Fetch;
    return {
      login: McpOAuth.login({ endpoint, redirectPort, clientName: "Cogwork", scopes: [], loginName }).pipe(
        Effect.mapError((error) => failure(error.message)),
        Effect.flatMap((grant) => notionGrant(endpoint, grant)),
        Effect.withSpan("notion.login"),
        Effect.provideService(BrowserOpener, opener),
        Effect.provideService(SecureRandom.SecureRandom, random),
        Effect.provideService(FetchHttpClient.Fetch, fetchFn),
      ),
    };
  }),
).pipe(Layer.provide(browserOpenerLayer));
