import { NodeSocket } from "@effect/platform-node";
import { Effect } from "effect";

export const isDaemonListening = (socketPath: string) =>
  NodeSocket.makeNet({ path: socketPath }).pipe(
    Effect.flatMap((socket) => Effect.scoped(socket.reader)),
    Effect.as(true),
    Effect.timeout(500),
    Effect.orElseSucceed(() => false),
  );
