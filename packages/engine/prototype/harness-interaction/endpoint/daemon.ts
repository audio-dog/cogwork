// PROTOTYPE, not for a pull request. The process that has the place of the daemon: one HTTP server
// on the loopback address with the MCP endpoint at `/mcp`. `/control` is for the drivers of the
// probe only. It has the place of the calls that the owner of a Harness process makes in the
// daemon: make a token, revoke a token, and read what the Tool host recorded.
import { createServer } from "node:http";

import { NodeHttpServer, NodeRuntime } from "@effect/platform-node";
import * as Config from "effect/Config";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import { HttpRouter, HttpServer, HttpServerResponse, type HttpServerRequest } from "effect/http";
import * as Layer from "effect/Layer";
import * as NetAddress from "effect/net/NetAddress";
import * as Schema from "effect/Schema";
import * as SynchronizedRef from "effect/SynchronizedRef";

import { Harness } from "./cogwork-tool.ts";
import * as McpEndpoint from "./mcp-endpoint.ts";
import { ProbeState, probeStateLayer, probeTools } from "./probe-tools.ts";
import * as ToolHost from "./tool-host.ts";

const ControlRequest = Schema.Union([
  Schema.Struct({
    op: Schema.Literal("issue"),
    thread: Schema.String,
    harness: Harness,
    process: Schema.String,
    tools: Schema.Array(Schema.String),
  }),
  Schema.Struct({ op: Schema.Literal("revoke"), token: Schema.String }),
  Schema.Struct({ op: Schema.Literal("records") }),
  Schema.Struct({ op: Schema.Literal("state") }),
  Schema.Struct({ op: Schema.Literal("answer"), id: Schema.String, answer: Schema.String }),
]);

const answerControl = Effect.fnUntraced(function* (
  host: ToolHost.ToolHostService,
  state: ProbeState["Service"],
  request: HttpServerRequest.HttpServerRequest,
) {
  const body = yield* Schema.decodeUnknownEffect(ControlRequest)(yield* request.json);
  if (body.op === "issue") {
    const { op: _, tools, ...caller } = body;
    return yield* HttpServerResponse.json({ token: yield* host.issue({ caller, tools }) });
  }
  if (body.op === "revoke") {
    yield* host.revoke(body.token);
    return yield* HttpServerResponse.json({});
  }
  if (body.op === "records") {
    return yield* HttpServerResponse.json({ records: yield* host.records });
  }
  const questions = yield* SynchronizedRef.get(state.questions);
  if (body.op === "answer") {
    const question = questions.find(({ id }) => id === body.id);
    const answered = question === undefined ? false : yield* Deferred.succeed(question.answer, body.answer);
    return yield* HttpServerResponse.json({ answered });
  }
  return yield* HttpServerResponse.json({
    marks: Object.fromEntries(yield* SynchronizedRef.get(state.marks)),
    started: yield* SynchronizedRef.get(state.started),
    questions: questions.map(({ id, thread, question }) => ({ id, thread, question })),
  });
}, Effect.orDie);

const control = Layer.unwrap(
  Effect.gen(function* () {
    const host = yield* ToolHost.ToolHost;
    const state = yield* ProbeState;
    return HttpRouter.add("POST", "/control", (request) => answerControl(host, state, request));
  }),
);

const announce = Layer.effectDiscard(
  Effect.gen(function* () {
    const server = yield* HttpServer.HttpServer;
    const port = NetAddress.isInetAddress(server.address) ? server.address.port : 0;
    yield* Effect.sync(() => process.stdout.write(`LISTENING http://127.0.0.1:${port}\n`));
  }),
);

const app = Layer.mergeAll(McpEndpoint.layer, control, announce).pipe(
  Layer.provide(ToolHost.layer(probeTools)),
  Layer.provide(probeStateLayer),
);

const server = Layer.unwrap(
  Effect.map(Config.Int("COGWORK_PROBE_PORT").pipe(Config.withDefault(0)), (port) =>
    HttpRouter.serve(app, { disableListenLog: true }).pipe(
      Layer.provide(NodeHttpServer.layer(createServer, { port, host: "127.0.0.1" })),
    ),
  ),
);

Layer.launch(server).pipe(NodeRuntime.runMain);
