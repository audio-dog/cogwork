import {
  type Connection,
  type ConnectionEstablishment,
  ConnectionFailure,
  type ConnectionMutationResult,
  type ConnectionPerson,
  ConnectionSource,
} from "@cogwork/contracts";
import { Linear, Providers } from "@cogwork/engine";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as Layer from "effect/Layer";

import { layer as credentialsLayer } from "./credentials";
import { browserOpenerLayer, loginKey, loginLinear, ProviderKeyError } from "./login";
import { defaultCredentialsPath, defaultSocketPath } from "./paths";
import { clientLayer, DaemonClient } from "./rpc";

const clientIdFlag = Flag.String("client-id").pipe(Flag.withDescription("Linear OAuth client id"));

const redirectPortFlag = Flag.Int("redirect-port").pipe(
  Flag.withDescription("Loopback OAuth callback port"),
  Flag.withDefault(Linear.OAuth.defaultRedirectPort),
);

const socketFlag = Flag.String("socket").pipe(
  Flag.withDescription("Path to the daemon control socket"),
  Flag.withDefault(defaultSocketPath),
);

const credentialsFlag = Flag.String("credentials").pipe(
  Flag.withDescription("Path to the stored OAuth credential file (0600)"),
  Flag.withDefault(defaultCredentialsPath),
);

const linearLoginLayer = (options: { readonly socket: string; readonly credentials: string }) =>
  Layer.mergeAll(
    clientLayer(options.socket),
    browserOpenerLayer.pipe(
      Layer.provideMerge(credentialsLayer(options.credentials)),
      Layer.provide(FetchHttpClient.layer),
    ),
  );

const runLogin = Effect.fn("login.linear")(
  (options: {
    readonly clientId: string;
    readonly redirectPort: number;
    readonly socket: string;
    readonly credentials: string;
  }) =>
    Effect.gen(function* () {
      const client = yield* DaemonClient;
      const connections = yield* client.GetConnections();
      const existing = connections.connections.find((item) => item.system === "linear")?.connection;
      const result = yield* loginLinear({
        clientId: options.clientId,
        redirectPort: options.redirectPort,
        expectedOrganization: existing?.account,
      });
      const establishment = {
        system: "linear",
        account: result.organization,
        source: ConnectionSource.cases.Stored.make({}),
      } satisfies ConnectionEstablishment;
      const mutation = existing
        ? client.ReconnectConnection({ establishment })
        : client.EstablishConnection({ establishment });
      yield* mutation;
      yield* Console.log(
        `Logged in to Linear org "${result.organization}" as ${result.actorUserId}; Connection established.`,
      );
    }).pipe(
      Effect.provide(linearLoginLayer(options)),
      Effect.tapError((error) => Console.error(error instanceof Error ? error.message : String(error))),
    ),
);

const linearCommand = Command.make("linear", {
  clientId: clientIdFlag,
  redirectPort: redirectPortFlag,
  socket: socketFlag,
  credentials: credentialsFlag,
}).pipe(Command.withHandler(runLogin));

const runDaemonLogin = <R extends ConnectionMutationResult, E>(
  system: "slack" | "notion" | "magic-patterns",
  label: string,
  login: (client: DaemonClient["Service"]) => Effect.Effect<R, E>,
  report: (connection: Connection, result: R) => string,
) =>
  Effect.fn(`login.${system}`)((options: { readonly socket: string }) =>
    Effect.gen(function* () {
      const result = yield* login(yield* DaemonClient);
      const connection = result.overview.connections.find((item) => item.system === system)?.connection;
      if (!connection) {
        return yield* new ConnectionFailure({
          operation: `login ${label}`,
          connectionId: null,
          message: `${label} login completed without a Connection`,
        });
      }
      yield* Console.log(report(connection, result));
    }).pipe(
      Effect.provide(clientLayer(options.socket)),
      Effect.tapError((error) => Console.error(error instanceof Error ? error.message : String(error))),
    ),
  );

const slackCommand = Command.make("slack", { socket: socketFlag }).pipe(
  Command.withHandler(
    runDaemonLogin(
      "slack",
      "Slack",
      (client) => client.LoginSlack(),
      (connection) => `Logged in to Slack team "${connection.account}"; Connection established.`,
    ),
  ),
);

const personOf = ({ name, email }: ConnectionPerson) => (email ? `${name} <${email}>` : name);

const notionCommand = Command.make("notion", { socket: socketFlag }).pipe(
  Command.withHandler(
    runDaemonLogin(
      "notion",
      "Notion",
      (client) => client.LoginNotion(),
      (connection, result) => `Connected ${connection.id} as ${personOf(result.person)}.`,
    ),
  ),
);

const magicPatternsCommand = Command.make("magic-patterns", { socket: socketFlag }).pipe(
  Command.withHandler(
    runDaemonLogin(
      "magic-patterns",
      "Magic Patterns",
      (client) => client.LoginMagicPatterns(),
      (connection) => `Connected ${connection.id}.`,
    ),
  ),
);

const providerFlag = Flag.String("provider").pipe(
  Flag.withDescription(
    `Provider id to store a key for (${Providers.supportedProviders.map(({ id }) => id).join(", ")})`,
  ),
);

const runKeyLogin = (options: { readonly provider: string; readonly credentials: string }) =>
  Effect.gen(function* () {
    yield* Console.error(`Paste your ${options.provider} API key, then press Enter and Ctrl-D:`);
    // Read from stdin, never an argv flag, so the key stays out of shell history and the process table.
    const key = yield* Effect.tryPromise({
      try: () => Array.fromAsync(process.stdin).then((chunks) => Buffer.concat(chunks).toString("utf8")),
      catch: (cause) =>
        new ProviderKeyError({
          message: `could not read the api key from stdin: ${cause instanceof Error ? cause.message : String(cause)}`,
        }),
    });
    const result = yield* loginKey({ provider: options.provider, key });
    yield* Console.log(`Stored an API key for ${result.displayName}.`);
  }).pipe(
    Effect.provide(Layer.provide(credentialsLayer(options.credentials), FetchHttpClient.layer)),
    Effect.tapError((error) => Console.error(error instanceof Error ? error.message : String(error))),
  );

const keyCommand = Command.make("key", {
  provider: providerFlag,
  credentials: credentialsFlag,
}).pipe(Command.withHandler(runKeyLogin));

export const loginCommand = Command.make("login").pipe(
  Command.withSubcommands([linearCommand, slackCommand, notionCommand, magicPatternsCommand, keyCommand]),
);
