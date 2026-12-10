// @effect-diagnostics-next-line nodeBuiltinImport:off
import * as Http from "node:http";

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import * as Effect from "effect/Effect";
import * as HttpServer from "effect/http/HttpServer";
import * as Layer from "effect/Layer";

export const loopbackServerLayer = (options: NodeHttpServer.Options) =>
  NodeHttpServer.layer(Http.createServer, options);

export const loopbackServer = (options: NodeHttpServer.Options) =>
  NodeHttpServer.make(Http.createServer, options);

const callbackDrainGrace = "1 second";

const closeServer = (server: Http.Server) => Effect.promise(() => server[Symbol.asyncDispose]());

const destroyConnections = (server: Http.Server) =>
  Effect.sync(() => {
    server.closeAllConnections();
  });

// A browser can leave a connection open with an unfinished request, and `server.close` waits for it
// until the browser drops it, which can take minutes. This finalizer must run before the unbounded
// close of `NodeHttpServer.make`.
const closeAfterDrainGrace = (server: Http.Server) =>
  closeServer(server).pipe(
    Effect.timeoutOrElse({
      duration: callbackDrainGrace,
      orElse: () => destroyConnections(server),
    }),
  );

export const oauthCallbackServerLayer = (options: NodeHttpServer.Options) =>
  Layer.mergeAll(
    Layer.effect(
      HttpServer.HttpServer,
      Effect.gen(function* () {
        const server = Http.createServer();
        const httpServer = yield* NodeHttpServer.make(() => server, options);
        yield* Effect.addFinalizer(() => closeAfterDrainGrace(server));
        return httpServer;
      }),
    ),
    NodeHttpServer.layerHttpServices,
  );
