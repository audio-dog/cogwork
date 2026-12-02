import { NodeSocket } from "@effect/platform-node";
import { Deferred, Effect, Option, Predicate, Scope } from "effect";
import * as Socket from "effect/socket/Socket";

import { type DaemonReachabilityError, waitForDaemonListening } from "./wait-for-socket";

export interface DaemonBridgeSink {
  readonly onData: (frame: Uint8Array) => void;
  readonly onClosed: (reason: string | null) => void;
}

type BridgeFailure = DaemonReachabilityError | Socket.SocketError;

export interface DaemonBridgePort {
  readonly connect: Effect.Effect<void, BridgeFailure>;
  readonly send: (frame: string) => Effect.Effect<void, Socket.SocketError>;
}

const connectTimeout = "10 seconds";

const closedReason = (error: BridgeFailure) => {
  if (!Socket.SocketError.is(error)) return Option.some(error.message);
  if (!Predicate.isTagged(error.reason, "SocketCloseError")) return Option.some(error.message);
  if (error.reason.code === 1000) return Option.none();
  return Option.some(error.reason.closeReason ?? error.message);
};

const deliverFrames = (
  pull: Effect.Effect<ReadonlyArray<Uint8Array>, Socket.SocketError>,
  sink: DaemonBridgeSink,
) =>
  pull.pipe(
    Effect.map((frames) => frames.forEach(sink.onData)),
    Effect.forever,
  );

const relayFrames = (
  socket: Socket.Socket,
  connected: Deferred.Deferred<void, BridgeFailure>,
  sink: DaemonBridgeSink,
) =>
  Socket.readerBytes(socket).pipe(
    Effect.tap(() => Deferred.succeed(connected, undefined)),
    Effect.flatMap((pull) => deliverFrames(pull, sink)),
    Effect.scoped,
  );

const listenAndRelay = (
  socketPath: string,
  socket: Socket.Socket,
  connected: Deferred.Deferred<void, BridgeFailure>,
  sink: DaemonBridgeSink,
) => waitForDaemonListening(socketPath).pipe(Effect.andThen(relayFrames(socket, connected, sink)));

const settleFailure = Effect.fn("DaemonBridge.settleFailure")(function* (
  connected: Deferred.Deferred<void, BridgeFailure>,
  sink: DaemonBridgeSink,
  error: BridgeFailure,
) {
  if (yield* Deferred.isDone(connected)) {
    sink.onClosed(Option.getOrNull(closedReason(error)));
    return;
  }
  yield* Deferred.fail(connected, error);
});

export const createDaemonBridgePort = Effect.fn("DaemonBridge.createPort")(function* (
  socketPath: string,
  sink: DaemonBridgeSink,
) {
  const scope = yield* Effect.scope;
  const socket = yield* NodeSocket.makeNet({ path: socketPath, openTimeout: connectTimeout });
  const writer = yield* socket.writer;
  const connected = yield* Deferred.make<void, BridgeFailure>();
  yield* Scope.addFinalizer(scope, Deferred.interrupt(connected));
  yield* listenAndRelay(socketPath, socket, connected, sink).pipe(
    Effect.catch((error: BridgeFailure) => settleFailure(connected, sink, error)),
    Effect.forkIn(scope),
  );

  return {
    connect: Deferred.await(connected),
    send: (frame: string) => writer.write(frame),
  } satisfies DaemonBridgePort;
});
