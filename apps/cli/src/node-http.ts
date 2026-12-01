// @effect-diagnostics-next-line nodeBuiltinImport:off
import * as Http from "node:http";

import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";

export const loopbackServerLayer = (options: NodeHttpServer.Options) =>
  NodeHttpServer.layer(Http.createServer, options);

export const loopbackServer = (options: NodeHttpServer.Options) =>
  NodeHttpServer.make(Http.createServer, options);
