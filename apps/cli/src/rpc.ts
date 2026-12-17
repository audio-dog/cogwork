import * as os from "node:os";

import { claudeCodeRunner, claudeCodeThreadHarness } from "@cogwork/claude-code";
import { codexRunner } from "@cogwork/codex-cli";
import { DaemonRpcs, type DataFolder, HarnessName, type WorkspaceId } from "@cogwork/contracts";
import { cursorRunner } from "@cogwork/cursor-acp";
import { ContextAssembler, Daemon, PerformanceHealth, Provider, Replay, ThreadStream } from "@cogwork/engine";
import * as NodeSocket from "@effect/platform-node/NodeSocket";
import * as NodeSocketServer from "@effect/platform-node/NodeSocketServer";
import * as Cause from "effect/Cause";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import type * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as FiberMap from "effect/FiberMap";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Ref from "effect/Ref";
import * as RpcClient from "effect/rpc/RpcClient";
import type { RpcClientError } from "effect/rpc/RpcClientError";
import type { ExitEncoded, FromClientEncoded, FromServerEncoded } from "effect/rpc/RpcMessage";
import * as RpcMiddleware from "effect/rpc/RpcMiddleware";
import * as RpcServer from "effect/rpc/RpcServer";
import * as Schema from "effect/Schema";
import * as Semaphore from "effect/Semaphore";
import * as Socket from "effect/socket/Socket";
import * as SocketServer from "effect/socket/SocketServer";
import * as Tuple from "effect/Tuple";

import { layer as credentialsLayer } from "./credentials";
import { granolaLoginLayer } from "./granola-login";
import { layer as ledgerLayer } from "./ledger";
import { magicPatternsLoginLayer } from "./magic-patterns-login";
import { loopbackServerLayer } from "./node-http";
import { notionLoginLayer } from "./notion-login";
import { readPerformanceHealthSnapshot } from "./performance-health";
import { contextFsLayer, gitLayer, worktreeManagerLayer } from "./platform";
import { slackLoginLayer } from "./slack-login";

export interface DaemonOptions {
  readonly dataFolder: DataFolder;
  readonly pollIntervalMillis: number;
  readonly drainGraceMillis: number;
  readonly telemetryEnabled: boolean;
  readonly performanceWorkspace?: WorkspaceId;
}

const prepareSocketDir = (socketPath: string) =>
  Effect.gen(function* () {
    const path = yield* Path.Path;
    const fs = yield* FileSystem.FileSystem;
    const dir = path.dirname(socketPath);
    yield* fs.makeDirectory(dir, { recursive: true, mode: 0o700 });
    yield* fs.chmod(dir, 0o700);
  });

export class DaemonSocketInUse extends Data.TaggedError("DaemonSocketInUse")<{
  readonly socketPath: string;
}> {
  override get message() {
    return `A daemon already listens on ${this.socketPath}`;
  }
}

const hasNoListener = Schema.is(Schema.Struct({ code: Schema.Literals(["ECONNREFUSED", "ENOENT"]) }));

const refuseListenedSocket = (socketPath: string) =>
  NodeSocket.makeNet({ path: socketPath, openTimeout: "1 second" }).pipe(
    Effect.flatMap((socket) => socket.reader),
    Effect.scoped,
    Effect.flatMap(() => new DaemonSocketInUse({ socketPath })),
    Effect.catchIf(
      (error) => Socket.isSocketError(error) && hasNoListener(error.reason.cause),
      () => Effect.void,
    ),
  );

const clearStaleSocket = (socketPath: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const info = yield* fs.stat(socketPath).pipe(Effect.orElseSucceed(() => null));
    if (info === null) return;
    if (info.type !== "Socket") {
      return yield* Effect.die(new Error(`Refusing to remove non-socket file at ${socketPath}`));
    }
    yield* refuseListenedSocket(socketPath);
    yield* fs.remove(socketPath, { force: true });
  });

const boundSocketServer = (socketPath: string) =>
  prepareSocketDir(socketPath).pipe(
    Effect.andThen(clearStaleSocket(socketPath)),
    Effect.map(() => NodeSocketServer.layer({ path: socketPath })),
    Layer.unwrap,
  );

const restrictedSocketServer = (socketPath: string) =>
  Layer.effectDiscard(
    Effect.gen(function* () {
      // Depend on SocketServer so this chmod runs after the bind creates the socket, never before.
      yield* SocketServer.SocketServer;
      const fs = yield* FileSystem.FileSystem;
      yield* fs.chmod(socketPath, 0o600);
    }),
  ).pipe(Layer.provideMerge(boundSocketServer(socketPath)));

export const transportLayer = (socketPath: string) =>
  RpcServer.layerProtocolSocketServer.pipe(Layer.provide(restrictedSocketServer(socketPath)));

const providerName = HarnessName.make("provider");
const cursorName = HarnessName.make("cursor");
const claudeName = HarnessName.make("claude");
const claudeRampRouterName = HarnessName.make("claude-ramp-router");
const codexName = HarnessName.make("codex");
const replayName = HarnessName.make("replay");

const standardHarnessRunners = [
  Provider.providerRunner({ name: providerName }),
  cursorRunner({ name: cursorName }),
  claudeCodeRunner({ name: claudeName, authentication: { mode: "host" } }),
  claudeCodeRunner({ name: claudeRampRouterName, authentication: { mode: "ramp-router" } }),
  codexRunner({ name: codexName }),
];

const replayFixturePath = Config.String("COGWORK_REPLAY_FIXTURE");

export const harnessRunners = Config.option(replayFixturePath).pipe(
  Effect.flatMap((fixturePath) =>
    Effect.forEach(
      Option.toArray(fixturePath),
      () => Replay.replayRunner({ name: replayName, fixturePath: replayFixturePath }),
      { concurrency: 1 },
    ),
  ),
  Effect.map((replayRunners) => [...standardHarnessRunners, ...replayRunners]),
);

export const daemonRpcDeadline = "5 minutes";

export class DaemonRpcTimeout extends Schema.TaggedError<
  DaemonRpcTimeout,
  { readonly brand: unique symbol }
>()("DaemonRpcTimeout", {
  rpc: Schema.String,
  deadline: Schema.String,
}) {
  override get message() {
    return `${this.rpc} did not answer within ${this.deadline}`;
  }
}

class DaemonDeadlineMiddleware extends RpcMiddleware.Service<DaemonDeadlineMiddleware>()(
  "@cogwork/cli/DaemonDeadlineMiddleware",
  { error: DaemonRpcTimeout },
) {}

const daemonClientRpcs = DaemonRpcs.middleware(DaemonDeadlineMiddleware);

export const makeDaemonClient = () => RpcClient.make(daemonClientRpcs);

export class DaemonClient extends Context.Service<
  DaemonClient,
  RpcClient.FromGroup<typeof daemonClientRpcs, RpcClientError>
>()("@cogwork/cli/rpc/DaemonClient") {}

type EncodedExit = ExitEncoded<unknown, unknown>;
type EncodedCause = Extract<EncodedExit, { readonly _tag: "Failure" }>["cause"][number];

const ClientMessage = Data.taggedEnum<FromClientEncoded>();
const ServerMessage = Data.taggedEnum<FromServerEncoded>();
const EncodedExit = Data.taggedEnum<EncodedExit>();
const EncodedCause = Data.taggedEnum<EncodedCause>();

type ClientDeadlineKeys = ReadonlyMap<number, ReadonlySet<string>>;

interface DeadlineRegistry {
  readonly claim: (clientId: number, key: string) => Effect.Effect<boolean>;
  readonly remove: (clientId: number, key: string) => Effect.Effect<void>;
  readonly removeClient: (clientId: number) => Effect.Effect<void>;
  readonly run: (clientId: number, key: string, effect: Effect.Effect<void>) => Effect.Effect<void>;
}

const deadlineKey = (clientId: number, requestId: string | number) => `${clientId}:${requestId}`;

const deadlineFailure = (tag: string, deadline: string) => {
  return new DaemonRpcTimeout({ rpc: tag, deadline });
};

const entriesWithoutKey = <K, V>(current: ReadonlyMap<K, V>, key: K) =>
  [...current].filter(([currentKey]) => currentKey !== key);

const replaceClientDeadlineKeys = (
  current: ClientDeadlineKeys,
  clientId: number,
  clientKeys: ReadonlySet<string>,
) => {
  const replacement = clientKeys.size === 0 ? [] : [Tuple.make(clientId, clientKeys)];
  return new Map([...entriesWithoutKey(current, clientId), ...replacement]);
};

const addDeadlineKey = (deadlineKeys: Ref.Ref<ClientDeadlineKeys>, clientId: number, key: string) =>
  Ref.update(deadlineKeys, (current) =>
    replaceClientDeadlineKeys(current, clientId, new Set([...(current.get(clientId) ?? []), key])),
  );

const claimClientDeadlineKey = (current: ClientDeadlineKeys, clientId: number, key: string) => {
  const clientKeys = current.get(clientId);
  if (!clientKeys?.has(key)) return Tuple.make(false, current);
  const remainingKeys = new Set([...clientKeys].filter((currentKey) => currentKey !== key));
  return Tuple.make(true, replaceClientDeadlineKeys(current, clientId, remainingKeys));
};

const claimDeadlineKey = (deadlineKeys: Ref.Ref<ClientDeadlineKeys>, clientId: number, key: string) =>
  Ref.modify(deadlineKeys, (current) => claimClientDeadlineKey(current, clientId, key));

const takeClientDeadlineKeys = (deadlineKeys: Ref.Ref<ClientDeadlineKeys>, clientId: number) =>
  Ref.modify(deadlineKeys, (current) =>
    Tuple.make([...(current.get(clientId) ?? [])], replaceClientDeadlineKeys(current, clientId, new Set())),
  );

const cancelResponseDeadline = (
  deadlines: DeadlineRegistry,
  clientId: number,
  response: FromServerEncoded,
) => {
  if (ServerMessage.$is("Chunk")(response) || ServerMessage.$is("Exit")(response)) {
    return deadlines.remove(clientId, deadlineKey(clientId, response.requestId));
  }
  if (ServerMessage.$is("ClientProtocolError")(response) || ServerMessage.$is("Defect")(response)) {
    return deadlines.removeClient(clientId);
  }
  return Effect.void;
};

const sendInterrupt = (
  upstream: RpcClient.Protocol["Service"],
  clientId: number,
  requestId: string | number,
) =>
  upstream
    .send(clientId, ClientMessage.Interrupt({ requestId }))
    .pipe(Effect.timeout("1 second"), Effect.ignoreCause);

const notifyDeadline = (
  handlers: Ref.Ref<ReadonlyMap<number, (response: FromServerEncoded) => Effect.Effect<void>>>,
  clientId: number,
  response: FromServerEncoded,
) => Ref.get(handlers).pipe(Effect.flatMap((current) => current.get(clientId)?.(response) ?? Effect.void));

function startDeadline(
  deadlines: DeadlineRegistry,
  handlers: Ref.Ref<ReadonlyMap<number, (response: FromServerEncoded) => Effect.Effect<void>>>,
  upstream: RpcClient.Protocol["Service"],
  encodeError: (error: DaemonRpcTimeout) => Effect.Effect<unknown, Schema.SchemaError>,
  deadline: `${number} ${Duration.Unit}`,
  clientId: number,
  request: Extract<FromClientEncoded, { readonly _tag: "Request" }>,
) {
  const key = deadlineKey(clientId, request.id);
  return deadlines.run(
    clientId,
    key,
    Effect.gen(function* () {
      yield* Effect.sleep(deadline);
      const claimed = yield* deadlines.claim(clientId, key);
      if (!claimed) return;
      const encodedError = yield* encodeError(deadlineFailure(request.tag, deadline)).pipe(Effect.orDie);
      yield* notifyDeadline(
        handlers,
        clientId,
        ServerMessage.Exit({
          requestId: request.id,
          exit: EncodedExit.Failure({ cause: [EncodedCause.Fail({ error: encodedError })] }),
        }),
      ).pipe(Effect.ensuring(sendInterrupt(upstream, clientId, request.id)));
    }).pipe(
      Effect.catchCauseIf(
        (cause) => !Cause.hasInterruptsOnly(cause),
        (cause) => Effect.logError("RPC deadline fiber failed", { cause }),
      ),
    ),
  );
}

export const daemonRpcDeadlineLayer = (
  deadline: `${number} ${Duration.Unit}`,
): Layer.Layer<RpcClient.Protocol, never, RpcClient.Protocol> =>
  Layer.effect(
    RpcClient.Protocol,
    Effect.gen(function* () {
      const upstream = yield* RpcClient.Protocol;
      const encodeError = Schema.encodeUnknownEffect(upstream.codecFor(DaemonRpcTimeout));
      const deadlineFibers = yield* FiberMap.make<string>();
      const deadlineKeys = yield* Ref.make<ClientDeadlineKeys>(new Map());
      const deadlineGate = Semaphore.makeUnsafe(1);
      const deadlines: DeadlineRegistry = {
        claim: (clientId, key) => deadlineGate.withPermits(1)(claimDeadlineKey(deadlineKeys, clientId, key)),
        remove: (clientId, key) =>
          deadlineGate.withPermits(1)(
            claimDeadlineKey(deadlineKeys, clientId, key).pipe(
              Effect.flatMap((claimed) => (claimed ? FiberMap.remove(deadlineFibers, key) : Effect.void)),
            ),
          ),
        removeClient: (clientId) =>
          deadlineGate.withPermits(1)(
            takeClientDeadlineKeys(deadlineKeys, clientId).pipe(
              Effect.flatMap((keys) =>
                Effect.forEach(keys, (key) => FiberMap.remove(deadlineFibers, key), {
                  discard: true,
                  concurrency: 1,
                }),
              ),
            ),
          ),
        run: (clientId, key, effect) =>
          deadlineGate.withPermits(1)(
            addDeadlineKey(deadlineKeys, clientId, key).pipe(
              Effect.andThen(FiberMap.run(deadlineFibers, key, effect, { startImmediately: true })),
              Effect.asVoid,
            ),
          ),
      };
      const handlers = yield* Ref.make<
        ReadonlyMap<number, (response: FromServerEncoded) => Effect.Effect<void>>
      >(new Map());

      return {
        run: (clientId, handler) =>
          Ref.update(handlers, (current) => new Map(current).set(clientId, handler)).pipe(
            Effect.andThen(
              upstream.run(clientId, (response) =>
                Effect.andThen(cancelResponseDeadline(deadlines, clientId, response), handler(response)),
              ),
            ),
            Effect.ensuring(deadlines.removeClient(clientId)),
            Effect.ensuring(Ref.update(handlers, (current) => new Map(entriesWithoutKey(current, clientId)))),
          ),
        send: (clientId, request, transferables) => {
          if (ClientMessage.$is("Interrupt")(request)) {
            return deadlines
              .remove(clientId, deadlineKey(clientId, request.requestId))
              .pipe(Effect.andThen(upstream.send(clientId, request, transferables)));
          }
          if (!ClientMessage.$is("Request")(request)) {
            return upstream.send(clientId, request, transferables);
          }
          return startDeadline(deadlines, handlers, upstream, encodeError, deadline, clientId, request).pipe(
            Effect.andThen(upstream.send(clientId, request, transferables)),
            Effect.onError(() => deadlines.remove(clientId, deadlineKey(clientId, request.id))),
          );
        },
        supportsAck: upstream.supportsAck,
        supportsTransferables: upstream.supportsTransferables,
        codecFor: upstream.codecFor,
      } satisfies RpcClient.Protocol["Service"];
    }),
  );

const performanceHealthLayer = (options: DaemonOptions) =>
  Layer.succeed(PerformanceHealth.PerformanceHealthSource, {
    snapshot: readPerformanceHealthSnapshot({
      enabled: options.telemetryEnabled,
      storePath: options.dataFolder.cache.telemetryStore,
    }),
  });

/**
 * PROTOTYPE of wayfinder ticket #1728: the Harness of the thread stream. A Scenario sets the two
 * variables to run the fake CLI of the live turn.
 */
const threadHarnessLayer = (dataFolder: DataFolder) =>
  Layer.effect(
    ThreadStream.ThreadHarness,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const executable = yield* Config.String("COGWORK_PROTOTYPE_THREAD_CLAUDE").pipe(
        Config.withDefault("claude"),
      );
      const model = yield* Config.String("COGWORK_PROTOTYPE_THREAD_MODEL").pipe(Config.withDefault("haiku"));
      const directory = path.join(dataFolder.root, "cache", "thread-prototype");
      yield* fs.makeDirectory(directory, { recursive: true });
      return { define: claudeCodeThreadHarness({ executable, model, directory }) };
    }),
  ).pipe(Layer.orDie);

export const serverLayer = (options: DaemonOptions) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const runners = yield* harnessRunners;
      const engineEntry = yield* path.fromFileUrl(new URL(import.meta.resolve("@cogwork/engine")));
      const userAgentsDir = path.join(os.homedir(), ".agents");
      const { dataFolder } = options;
      return Daemon.serverLayer({
        transport: transportLayer(dataFolder.socket),
        toolGateServer: loopbackServerLayer({ host: "127.0.0.1", port: 0 }),
        credentials: credentialsLayer(dataFolder.credentials),
        granolaLogin: granolaLoginLayer(),
        slackLogin: slackLoginLayer(),
        notionLogin: notionLoginLayer,
        magicPatternsLogin: magicPatternsLoginLayer,
        contextAssembler: ContextAssembler.layer({
          homeDir: dataFolder.root,
          runPlansDir: dataFolder.cache.runPlans,
          userAgentsDir,
          operatingInstructionsDir: path.resolve(path.dirname(engineEntry), "../operating-instructions"),
        }).pipe(Layer.provide(contextFsLayer)),
        runLedger: ledgerLayer,
        controlStorePath: dataFolder.controlStore,
        controlStoreBackupDirectory: dataFolder.cache.controlStoreBackups,
        userAgentsDir,
        worktrees: worktreeManagerLayer(dataFolder.socket),
        harnessRunners: runners,
        threadHarness: threadHarnessLayer(dataFolder),
        appVersion: "0.0.1",
        performanceEvidenceRoot: dataFolder.cache.performanceEvidence,
        performanceHealth: performanceHealthLayer(options),
        performanceIssueWorkspace: options.performanceWorkspace,
      });
    }),
  ).pipe(Layer.provide(gitLayer));

export const clientLayer = (socketPath: string) =>
  Layer.effect(DaemonClient, makeDaemonClient()).pipe(
    Layer.provideMerge(daemonRpcDeadlineLayer(daemonRpcDeadline)),
    Layer.provide(RpcClient.layerProtocolSocket()),
    Layer.provide(NodeSocket.layerNet({ path: socketPath })),
    Layer.provide(Daemon.serializationLayer),
  );
