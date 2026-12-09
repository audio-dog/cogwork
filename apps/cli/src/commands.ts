import type { DataFolder } from "@cogwork/contracts";
import { readControlStore } from "@cogwork/engine";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import { RpcClientError } from "effect/rpc/RpcClientError";
import * as Schema from "effect/Schema";
import { SocketErrorReason, SocketOpenError } from "effect/socket/Socket";

import { dataFolder } from "./data-folder";
import { clientLayer, DaemonClient } from "./rpc";

export const withDataFolder =
  <Input, A, E, R>(handler: (input: Input, folder: DataFolder) => Effect.Effect<A, E, R>) =>
  (input: Input) =>
    Effect.flatMap(dataFolder, (folder) => handler(input, folder));

export const withSocket = <Input, A, E, R>(
  handler: (options: Input & { readonly socket: string }) => Effect.Effect<A, E, R>,
) => withDataFolder((input: Input, folder) => handler({ ...input, socket: folder.socket }));

const isUnavailableDaemonError = <E>(error: E) =>
  Schema.is(SocketOpenError)(error) ||
  (Schema.is(RpcClientError)(error) && Schema.is(SocketOpenError)(error.reason));

const isDaemonTransportError = <E>(error: E) =>
  Schema.is(SocketErrorReason)(error) ||
  (Schema.is(RpcClientError)(error) && Schema.is(SocketErrorReason)(error.reason));

export const daemonOrStore = <A, E, R, E2, R2>(
  daemon: Effect.Effect<A, E | RpcClientError, R>,
  store: Effect.Effect<A, E2, R2>,
): Effect.Effect<A, E | E2 | RpcClientError, R | R2> =>
  Effect.catchIf(daemon, isUnavailableDaemonError, () => store);

export const reportDaemonTransportError = <E>(socketPath: string, error: E) =>
  isDaemonTransportError(error)
    ? Console.error(`Could not reach cogwork daemon at ${socketPath}: ${String(error)}`)
    : Effect.void;

export const overSocket = <E, R>(effect: Effect.Effect<void, E, R>, socketPath: string) =>
  effect.pipe(
    Effect.provide(clientLayer(socketPath)),
    Effect.tapError((error) => reportDaemonTransportError(socketPath, error)),
  );

export interface ControlStoreReadOptions {
  readonly socketPath: string;
  readonly controlStorePath: string;
}

export const currentControlStore = (options: ControlStoreReadOptions) =>
  daemonOrStore(
    Effect.gen(function* () {
      const client = yield* DaemonClient;
      return yield* client.GetControlStore();
    }).pipe(Effect.provide(clientLayer(options.socketPath))),
    readControlStore(options.controlStorePath),
  );
