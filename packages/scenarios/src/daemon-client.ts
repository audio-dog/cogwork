import { DaemonRpcs, dataFolderSetting, resolveDataFolder } from "@cogwork/contracts";
import * as NodeSocket from "@effect/platform-node/NodeSocket";
import { ConfigProvider, Data, Deferred, Effect, Layer, Path, Schedule, Schema } from "effect";
import type * as Rpc from "effect/rpc/Rpc";
import * as RpcClient from "effect/rpc/RpcClient";
import type * as RpcGroup from "effect/rpc/RpcGroup";
import * as RpcSchema from "effect/rpc/RpcSchema";
import * as RpcSerialization from "effect/rpc/RpcSerialization";

type DaemonRpc = RpcGroup.Rpcs<typeof DaemonRpcs>;
type StreamRpc = Extract<DaemonRpc, { readonly successSchema: RpcSchema.Stream<Schema.Top, Schema.Top> }>;
type AnswerRpc = Exclude<DaemonRpc, StreamRpc>;
type AnswerRpcNamed<Name extends AnswerRpc["_tag"]> = Rpc.ExtractTag<AnswerRpc, Name>;
type CommandInput = AnswerRpc["payloadSchema"]["Encoded"];
type InputOf<Name extends AnswerRpc["_tag"]> = AnswerRpcNamed<Name>["payloadSchema"]["Encoded"];

export type Send = <Name extends AnswerRpc["_tag"]>(
  command: Name,
  ...input: InputOf<Name> extends void ? [] : [input: InputOf<Name>]
) => Promise<Rpc.Success<AnswerRpcNamed<Name>>>;

const connectDeadline = "10 seconds";
const answerDeadline = "5 minutes";
const connectAttempts = Schedule.spaced("50 millis");

export class DaemonUnreachable extends Data.TaggedError("DaemonUnreachable")<{
  readonly socket: string;
}> {
  override get message() {
    return `No daemon listened on ${this.socket} within ${connectDeadline}.`;
  }
}

export class CommandError extends Data.TaggedError("CommandError")<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

const socketOf = (dataFolder: string) =>
  resolveDataFolder(dataFolder).pipe(
    Effect.map(({ socket }) => socket),
    Effect.provide(Path.layer),
    Effect.provideService(
      ConfigProvider.ConfigProvider,
      ConfigProvider.fromUnknown({ [dataFolderSetting]: dataFolder }),
    ),
  );

const protocolLayer = (socket: string, connected: Deferred.Deferred<void>) =>
  RpcClient.layerProtocolSocket({ retryPolicy: connectAttempts }).pipe(
    Layer.provide(
      Layer.succeed(RpcClient.ConnectionHooks, {
        onConnect: Effect.asVoid(Deferred.succeed(connected, undefined)),
        onDisconnect: Effect.void,
      }),
    ),
    Layer.provide(NodeSocket.layerNet({ path: socket })),
    Layer.provide(RpcSerialization.layerNdjson),
  );

export const daemonClient = Effect.fn("daemonClient")(function* (dataFolder: string) {
  const socket = yield* socketOf(dataFolder);
  const connected = yield* Deferred.make<void>();
  const protocol = yield* Layer.build(protocolLayer(socket, connected));
  yield* Deferred.await(connected).pipe(
    Effect.timeoutOrElse({
      duration: connectDeadline,
      orElse: () => new DaemonUnreachable({ socket }),
    }),
  );
  return yield* RpcClient.make(DaemonRpcs, { flatten: true }).pipe(Effect.provideContext(protocol));
});

const isStreamRpc = (rpc: DaemonRpc): rpc is StreamRpc => RpcSchema.isStreamSchema(rpc.successSchema);

const answerOf = Effect.fn("answerOf")(function* (dataFolder: string, rpc: AnswerRpc, input: CommandInput) {
  const payload = yield* Schema.decodeEffect(rpc.payloadSchema)(input);
  const client = yield* daemonClient(dataFolder);
  return yield* client(rpc._tag, payload);
}, Effect.scoped);

export const sendCommand = (dataFolder: string, command: string, input: CommandInput) => {
  const rpc = DaemonRpcs.requests.get(command);
  if (rpc === undefined) {
    return Effect.fail(new CommandError({ message: `The daemon has no command \`${command}\`.` }));
  }
  if (isStreamRpc(rpc)) {
    return Effect.fail(
      new CommandError({
        message: `\`${command}\` gives a stream, and \`send\` is for one answer. Use \`daemonClient\`.`,
      }),
    );
  }
  return answerOf(dataFolder, rpc, input).pipe(
    Effect.timeout(answerDeadline),
    Effect.mapError((cause) => new CommandError({ message: `The command \`${command}\` failed.`, cause })),
  );
};
