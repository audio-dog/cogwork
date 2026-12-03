import type { ConnectionId, PluginMcpServerTools, RunPlanPolicyProfile } from "@cogwork/contracts";
import * as Context from "effect/Context";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as Hex from "effect/encoding/Hex";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpServer from "effect/http/HttpServer";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Redacted from "effect/Redacted";
import * as Ref from "effect/Ref";
import type * as Scope from "effect/Scope";

import { ConnectionStore } from "./connection";
import { McpServerUnready, verifyMcpServer } from "./mcp-server-verify";
import { type GateRegistration, gateHandler } from "./tool-gate-http";

export interface GatedMcpServer {
  readonly identity: string;
  readonly endpoint: string;
  readonly tools: PluginMcpServerTools;
  readonly connectionId: ConnectionId | null;
}

export interface ToolGateService {
  readonly endpoint: string;
  readonly open: (
    profile: RunPlanPolicyProfile,
    servers: ReadonlyArray<GatedMcpServer>,
  ) => Effect.Effect<ReadonlyMap<string, Redacted.Redacted<string>>, never, Scope.Scope>;
  readonly verify: (server: GatedMcpServer) => Effect.Effect<void, McpServerUnready>;
}

export class ToolGate extends Context.Service<ToolGate, ToolGateService>()(
  "@cogwork/engine/tool-gate/ToolGate",
) {}

const gateTokenBytes = 32;

const allowedTools = (profile: RunPlanPolicyProfile, tools: PluginMcpServerTools) =>
  new Set(profile === "full" ? [...tools.read, ...tools.write] : tools.read);

const loopbackEndpoint = Effect.fn("ToolGate.loopbackEndpoint")(function* (
  address: HttpServer.HttpServer["Service"]["address"],
) {
  if (Predicate.isTagged(address, "UnixPathAddress")) {
    return yield* Effect.die("the Tool gate needs a TCP loopback server, not a Unix socket");
  }
  return `http://127.0.0.1:${address.port}/mcp`;
});

export const make = Effect.gen(function* () {
  const server = yield* HttpServer.HttpServer;
  const client = yield* HttpClient.HttpClient;
  const random = yield* SecureRandom.SecureRandom;
  const connections = yield* ConnectionStore;
  const registrations = yield* Ref.make<ReadonlyMap<string, GateRegistration>>(new Map());

  const bearerOf = Effect.fn("ToolGate.bearerOf")(function* (connectionId: ConnectionId | null) {
    if (connectionId === null) return null;
    return (yield* connections.bearer(connectionId)).token;
  });

  const register = (token: string, registration: GateRegistration) =>
    Ref.update(registrations, (current) => new Map([...current, [token, registration]]));

  const revoke = (token: string) =>
    Ref.update(registrations, (current) => new Map([...current].filter(([key]) => key !== token)));

  const grant = (profile: RunPlanPolicyProfile) => (gated: GatedMcpServer) =>
    Effect.acquireRelease(
      random.randomBytes(gateTokenBytes).pipe(
        Effect.map(Hex.encode),
        Effect.tap((token) =>
          register(token, {
            endpoint: gated.endpoint,
            tools: allowedTools(profile, gated.tools),
            bearer: bearerOf(gated.connectionId),
          }),
        ),
      ),
      revoke,
    ).pipe(Effect.map((token) => [gated.identity, Redacted.make(token)] as const));

  yield* server.serve(
    gateHandler(client, (token) =>
      Effect.map(Ref.get(registrations), (current) => (token === undefined ? undefined : current.get(token))),
    ),
  );

  return ToolGate.of({
    endpoint: yield* loopbackEndpoint(server.address),
    open: Effect.fn("ToolGate.open")(function* (profile, servers) {
      return new Map(yield* Effect.forEach(servers, grant(profile), { concurrency: 1 }));
    }),
    verify: Effect.fn("ToolGate.verify")(function* (gated) {
      const bearer = yield* bearerOf(gated.connectionId).pipe(
        Effect.mapError(
          ({ message }) =>
            new McpServerUnready({ message: `its Connection credential could not be read: ${message}` }),
        ),
      );
      yield* verifyMcpServer(client, gated.endpoint, bearer);
    }),
  });
});

export const layer = Layer.effect(ToolGate, make);
