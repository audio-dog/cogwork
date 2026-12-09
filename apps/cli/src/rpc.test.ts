import * as NodeServices from "@effect/platform-node/NodeServices";
import * as NodeSocket from "@effect/platform-node/NodeSocket";
import { assert, describe, it, layer } from "@effect/vitest";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Fiber from "effect/Fiber";
import * as FileSystem from "effect/FileSystem";
import * as Latch from "effect/Latch";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as Path from "effect/Path";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as RpcClient from "effect/rpc/RpcClient";
import type { ExitEncoded, FromClientEncoded, FromServerEncoded } from "effect/rpc/RpcMessage";
import * as RpcSerialization from "effect/rpc/RpcSerialization";
import * as Scheduler from "effect/Scheduler";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import { TestClock } from "effect/testing";

import { defaultSocketPath } from "./paths";
import {
  DaemonRpcTimeout,
  DaemonSocketInUse,
  daemonRpcDeadline,
  daemonRpcDeadlineLayer,
  makeDaemonClient,
  transportLayer,
} from "./rpc";

const interruptionGate = Latch.makeUnsafe();
const ClientMessage = Data.taggedEnum<FromClientEncoded>();
const ServerMessage = Data.taggedEnum<FromServerEncoded>();
const EncodedExit = Data.taggedEnum<ExitEncoded<unknown, unknown>>();

const assertDeadlineError = <E>(error: E, tag: string) => {
  assert.isTrue(Schema.is(DaemonRpcTimeout)(error));
  if (!Schema.is(DaemonRpcTimeout)(error)) return;
  assert.strictEqual(error.rpc, tag);
  assert.strictEqual(error.deadline, "5 minutes");
  assert.include(error.message, `${tag} did not answer within 5 minutes`);
};

const assertTimedOutMessages = (messages: ReadonlyArray<FromClientEncoded>) => {
  assert.deepStrictEqual(
    messages.map((message) => message._tag),
    ["Request", "Interrupt"],
  );
  assert.strictEqual(messages[0]?._tag, "Request");
  assert.strictEqual(messages[1]?._tag, "Interrupt");
  if (!Predicate.isTagged(messages[0], "Request") || !Predicate.isTagged(messages[1], "Interrupt")) return;
  assert.strictEqual(messages[1].requestId, messages[0].id);
};

class ResponseGate extends Context.Service<ResponseGate, Latch.Latch>()(
  "@cogwork/cli/rpc.test/ResponseGate",
) {
  static readonly layer = Layer.effect(ResponseGate, Latch.make());
}

class DeadlineDefectLog extends Context.Service<DeadlineDefectLog, Deferred.Deferred<void>>()(
  "@cogwork/cli/rpc.test/DeadlineDefectLog",
) {
  static readonly layer = Layer.effect(DeadlineDefectLog, Deferred.make<void>());
  static readonly captureLayer = Logger.layer([
    Effect.map(DeadlineDefectLog, (logged) =>
      Logger.make(({ message }) => {
        if (String(message).includes("RPC deadline fiber failed")) Deferred.doneUnsafe(logged, Effect.void);
      }),
    ),
  ]).pipe(Layer.provideMerge(DeadlineDefectLog.layer));
}

class SentMessages extends Context.Service<SentMessages, Ref.Ref<ReadonlyArray<FromClientEncoded>>>()(
  "@cogwork/cli/rpc.test/SentMessages",
) {
  static readonly layer = Layer.effect(SentMessages, Ref.make<ReadonlyArray<FromClientEncoded>>([]));

  static readonly clientLayer = daemonRpcDeadlineLayer(daemonRpcDeadline).pipe(
    Layer.provide(
      Layer.effect(
        RpcClient.Protocol,
        RpcClient.Protocol.make(() =>
          Effect.gen(function* () {
            const messages = yield* SentMessages;
            const serialization = yield* RpcSerialization.RpcSerialization;
            return {
              send: (_clientId, message) =>
                Effect.andThen(
                  Ref.update(messages, (current) => [...current, message]),
                  ClientMessage.$is("Request")(message) ? interruptionGate.await : Effect.void,
                ),
              supportsAck: true,
              supportsTransferables: false,
              codecFor: serialization.codecFor,
            };
          }),
        ),
      ),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provideMerge(SentMessages.layer),
  );

  static readonly respondingClientLayer = daemonRpcDeadlineLayer("1 second").pipe(
    Layer.provide(
      Layer.effect(
        RpcClient.Protocol,
        RpcClient.Protocol.make((writeResponse) =>
          Effect.gen(function* () {
            const messages = yield* SentMessages;
            const responseGate = yield* ResponseGate;
            const serialization = yield* RpcSerialization.RpcSerialization;
            return {
              send: (clientId, message) =>
                Effect.andThen(
                  Ref.update(messages, (current) => [...current, message]),
                  ClientMessage.$is("Request")(message)
                    ? Effect.andThen(
                        responseGate.await,
                        writeResponse(
                          clientId,
                          ServerMessage.Exit({
                            requestId: message.id,
                            exit: EncodedExit.Success({ value: [] }),
                          }),
                        ),
                      )
                    : Effect.void,
                ),
              supportsAck: true,
              supportsTransferables: false,
              codecFor: serialization.codecFor,
            };
          }),
        ),
      ),
    ),
    Layer.provide(RpcSerialization.layerNdjson),
    Layer.provideMerge(Layer.merge(SentMessages.layer, ResponseGate.layer)),
  );
}

const makeSocketFixture = Effect.fn("test.makeSocketFixture")(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const home = yield* fs.makeTempDirectoryScoped({ prefix: "cf-" });
  const dir = path.join(home, "home");
  return { dir, socketPath: path.join(dir, "d.sock") };
});

class SocketFixture extends Context.Service<
  SocketFixture,
  { readonly dir: string; readonly socketPath: string }
>()("@cogwork/cli/rpc.test/SocketFixture") {
  static readonly layer = Layer.effect(SocketFixture, makeSocketFixture());
  static readonly looseDirectoryLayer = Layer.effect(
    SocketFixture,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const fixture = yield* makeSocketFixture();
      yield* fs.makeDirectory(fixture.dir, { mode: 0o755 });
      return fixture;
    }),
  );
}

const socketTestLayer = <E, R>(fixtureLayer: Layer.Layer<SocketFixture, E, R>) =>
  Layer.unwrap(
    Effect.map(SocketFixture, ({ socketPath }) =>
      transportLayer(socketPath).pipe(Layer.provide(RpcSerialization.layerNdjson)),
    ),
  ).pipe(Layer.provideMerge(fixtureLayer), Layer.provideMerge(NodeServices.layer));

const acceptsConnections = (socketPath: string) =>
  NodeSocket.makeNet({ path: socketPath }).pipe(
    Effect.flatMap((socket) => Effect.scoped(socket.reader)),
    Effect.as(true),
    Effect.orElseSucceed(() => false),
  );

const withTransport = <A, E, R>(socketPath: string, effect: Effect.Effect<A, E, R>) =>
  effect.pipe(
    Effect.provide(Layer.provide(transportLayer(socketPath), RpcSerialization.layerNdjson)),
    Effect.scoped,
  );

describe("daemon socket", () => {
  layer(SentMessages.clientLayer)((it) => {
    it.effect("fails a daemon call that does not answer before the deadline", () =>
      Effect.gen(function* () {
        const client = yield* makeDaemonClient();
        const messages = yield* SentMessages;
        const fiber = yield* Effect.flip(client.ListRuns()).pipe(
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Effect.yieldNow;
        yield* TestClock.adjust(daemonRpcDeadline);

        assertDeadlineError(yield* Fiber.join(fiber), "ListRuns");
        yield* Effect.yieldNow;
        assertTimedOutMessages(yield* Ref.get(messages));
      }).pipe(Effect.scoped),
    );
  });

  it.effect("cancels only the disconnected client's deadlines", () =>
    Effect.gen(function* () {
      const ownerScope = yield* Effect.scope;
      const firstClientScope = yield* Scope.fork(ownerScope);
      const secondClientScope = yield* Scope.fork(ownerScope);
      const firstClient = yield* makeDaemonClient().pipe(
        Effect.provideService(Scope.Scope, firstClientScope),
      );
      const secondClient = yield* makeDaemonClient().pipe(
        Effect.provideService(Scope.Scope, secondClientScope),
      );
      const messages = yield* SentMessages;
      const first = yield* Effect.forkChild(firstClient.ListRuns(), { startImmediately: true });
      const second = yield* Effect.forkChild(secondClient.GetStatus(), { startImmediately: true });

      yield* Effect.yieldNow;
      const requestIds = (yield* Ref.get(messages)).flatMap((message) =>
        ClientMessage.$is("Request")(message) ? [message.id] : [],
      );
      assert.lengthOf(requestIds, 2);

      yield* Scope.close(firstClientScope, Exit.void);
      const messagesAfterDisconnect = yield* Ref.get(messages);
      yield* TestClock.adjust(daemonRpcDeadline);
      const deadlineMessages = (yield* Ref.get(messages)).slice(messagesAfterDisconnect.length);

      assert.deepStrictEqual(
        deadlineMessages.map((message) => message._tag),
        ["Interrupt"],
      );
      assert.strictEqual(deadlineMessages[0]?._tag, "Interrupt");
      if (!Predicate.isTagged(deadlineMessages[0], "Interrupt")) return;
      assert.strictEqual(deadlineMessages[0].requestId, requestIds[1]);

      yield* Scope.close(secondClientScope, Exit.void);
      yield* Fiber.interruptAll([first, second]);
    }).pipe(Effect.provide(SentMessages.clientLayer), Effect.scoped),
  );

  it.effect("logs a deadline fiber defect", () =>
    Effect.gen(function* () {
      const logged = yield* DeadlineDefectLog;
      const messages = yield* SentMessages;
      const protocol = yield* RpcClient.Protocol;
      const runFiber = yield* protocol
        .run(100, () => Effect.die("deadline handler defect"))
        .pipe(Effect.forkChild({ startImmediately: true }));
      const sendFiber = yield* protocol
        .send(100, ClientMessage.Request({ id: "defect-request", tag: "ListRuns", payload: {}, headers: [] }))
        .pipe(Effect.forkChild({ startImmediately: true }));

      yield* Effect.yieldNow;
      yield* TestClock.adjust(daemonRpcDeadline);
      yield* Deferred.await(logged);

      assert.deepStrictEqual(
        (yield* Ref.get(messages)).map((message) => message._tag),
        ["Request", "Interrupt"],
      );
      yield* Fiber.interruptAll([runFiber, sendFiber]);
    }).pipe(
      Effect.provide(Layer.merge(SentMessages.clientLayer, DeadlineDefectLog.captureLayer)),
      Effect.scoped,
    ),
  );

  layer(SentMessages.respondingClientLayer)((it) => {
    it.effect("does not time out after a response wins the deadline race", () =>
      Effect.gen(function* () {
        const client = yield* makeDaemonClient();
        const messages = yield* SentMessages;
        const responseGate = yield* ResponseGate;
        const fiber = yield* client
          .ListRuns()
          .pipe(
            Effect.provideService(Scheduler.MaxOpsBeforeYield, 4),
            Effect.forkChild({ startImmediately: true }),
          );

        yield* Effect.yieldNow;
        yield* responseGate.open;
        yield* TestClock.adjust("1 second");

        assert.deepStrictEqual(yield* Fiber.join(fiber), []);
        yield* Effect.yieldNow;
        assert.deepStrictEqual(
          (yield* Ref.get(messages)).map((message) => message._tag),
          ["Request"],
        );
      }).pipe(Effect.scoped),
    );
  });

  layer(SentMessages.clientLayer)((it) => {
    it.effect("fails a watch stream that never sends its first event before the deadline", () =>
      Effect.gen(function* () {
        const client = yield* makeDaemonClient();
        const messages = yield* SentMessages;
        const fiber = yield* Effect.flip(client.WatchEvents().pipe(Stream.runHead)).pipe(
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Effect.yieldNow;
        yield* TestClock.adjust(daemonRpcDeadline);

        assertDeadlineError(yield* Fiber.join(fiber), "WatchEvents");
        yield* Effect.yieldNow;
        assertTimedOutMessages(yield* Ref.get(messages));
      }).pipe(Effect.scoped),
    );
  });

  layer(SentMessages.clientLayer)((it) => {
    it.effect("keeps each concurrent daemon call on its own deadline", () =>
      Effect.gen(function* () {
        const client = yield* makeDaemonClient();
        const first = yield* Effect.flip(client.ListRuns()).pipe(
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Effect.yieldNow;
        yield* TestClock.adjust("4 minutes");

        const second = yield* Effect.flip(client.GetStatus()).pipe(
          Effect.forkChild({ startImmediately: true }),
        );

        yield* Effect.yieldNow;
        yield* TestClock.adjust("1 minute");

        assertDeadlineError(yield* Fiber.join(first), "ListRuns");
        assert.isUndefined(second.pollUnsafe());

        yield* TestClock.adjust("4 minutes");

        assertDeadlineError(yield* Fiber.join(second), "GetStatus");
      }).pipe(Effect.scoped),
    );
  });

  it.effect("lives under the ~/.cogwork home", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const socketPath = yield* defaultSocketPath;
      assert.strictEqual(path.basename(path.dirname(socketPath)), ".cogwork");
      assert.strictEqual(path.basename(socketPath), "cogwork.sock");
    }).pipe(Effect.provide(NodeServices.layer)),
  );

  it.effect("binds a 0600 socket inside a freshly created 0700 directory", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { dir, socketPath } = yield* SocketFixture;

      assert.strictEqual((yield* fs.stat(socketPath)).mode & 0o777, 0o600);
      assert.strictEqual((yield* fs.stat(dir)).mode & 0o777, 0o700);
    }).pipe(Effect.provide(socketTestLayer(SocketFixture.layer))),
  );

  it.effect("tightens a pre-existing loose socket directory to 0700", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { dir } = yield* SocketFixture;

      assert.strictEqual((yield* fs.stat(dir)).mode & 0o777, 0o700);
    }).pipe(Effect.provide(socketTestLayer(SocketFixture.looseDirectoryLayer))),
  );

  it.effect("releases the socket on scope teardown, leaving nothing to leak", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { socketPath } = yield* SocketFixture;

      yield* withTransport(
        socketPath,
        Effect.map(fs.exists(socketPath), (exists) => assert.isTrue(exists)),
      );

      assert.isFalse(yield* fs.exists(socketPath));

      yield* withTransport(socketPath, Effect.void);
    }).pipe(Effect.provide(Layer.provideMerge(SocketFixture.layer, NodeServices.layer))),
  );

  it.effect("refuses to take the socket of a daemon that still listens on it", () =>
    Effect.gen(function* () {
      const { socketPath } = yield* SocketFixture;

      yield* withTransport(
        socketPath,
        Effect.gen(function* () {
          const error = yield* Effect.flip(withTransport(socketPath, Effect.void));

          assert.instanceOf(error, DaemonSocketInUse);
          assert.include(error.message, socketPath);
          assert.isTrue(yield* acceptsConnections(socketPath));
        }),
      );
    }).pipe(Effect.provide(Layer.provideMerge(SocketFixture.layer, NodeServices.layer))),
  );

  it.effect("replaces a socket file that no daemon listens on", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const { socketPath } = yield* SocketFixture;
      const boundPath = `${socketPath}.bound`;
      yield* withTransport(boundPath, fs.rename(boundPath, socketPath));
      assert.strictEqual((yield* fs.stat(socketPath)).type, "Socket");
      assert.isFalse(yield* acceptsConnections(socketPath));

      yield* withTransport(
        socketPath,
        Effect.map(acceptsConnections(socketPath), (accepts) => assert.isTrue(accepts)),
      );
    }).pipe(Effect.provide(Layer.provideMerge(SocketFixture.layer, NodeServices.layer))),
  );
});
