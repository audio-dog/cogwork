import { EventEmitter, once } from "node:events";
import * as net from "node:net";

import { NodeServices } from "@effect/platform-node";
import { afterEach, assert, layer } from "@effect/vitest";
import { Effect, FileSystem, Path } from "effect";

import { IpcChannel } from "../shared/ipc";
import { registerIpc } from "./ipc";
import {
  chooseFolder,
  deps,
  FakeSender,
  invoke,
  ipc,
  makeRuntime,
  notifications,
  rejectionMessage,
} from "./ipc-fixtures";

afterEach(() => {
  ipc.handlers.clear();
  ipc.listeners.clear();
});

const temporarySocketPath = (name: string) =>
  Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const directory = yield* fileSystem.makeTempDirectoryScoped({ prefix: "cf-ipc-" });
    return path.join(directory, name);
  });

const scopedServer = (onConnection?: (socket: net.Socket) => void) =>
  Effect.sync(() => new net.Server(onConnection)).pipe(Effect.acquireDisposable);

const listen = (server: net.Server, socketPath: string) =>
  Effect.promise(() => once(server.listen(socketPath), "listening")).pipe(Effect.asVoid);

layer(NodeServices.layer)((it) => {
  it.effect("closes a renderer's socket when the renderer is destroyed", () =>
    Effect.gen(function* () {
      const socketPath = yield* temporarySocketPath("daemon.sock");
      const accepted = Promise.withResolvers<net.Socket>();
      const closed = Promise.withResolvers<void>();
      const server = yield* scopedServer((socket) => {
        accepted.resolve(socket);
        socket.once("close", () => closed.resolve());
      });
      yield* listen(server, socketPath);
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();

      registerIpc(deps(socketPath, runtime));
      const connect = ipc.handlers.get(IpcChannel.rpcConnect);
      assert.isDefined(connect, "RPC connect handler was not registered");

      yield* invoke(connect, { sender }, 1);
      const socket = yield* Effect.promise(() => accepted.promise);
      sender.emit("destroyed");
      yield* Effect.promise(() => closed.promise);

      assert.isTrue(socket.destroyed);
    }),
  );

  // Real `ipcMain.handle` structured-clones the resolved value to send it to the renderer; the
  // fake in `ipc-fixtures` does not, so a non-cloneable value (an Effect port, a function) passes every
  // other test here yet rejects at runtime with "An object could not be cloned".
  it.effect("resolves connect with a value Electron can clone across IPC", () =>
    Effect.gen(function* () {
      const socketPath = yield* temporarySocketPath("daemon.sock");
      const server = yield* scopedServer();
      yield* listen(server, socketPath);
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();

      registerIpc(deps(socketPath, runtime));
      const connect = ipc.handlers.get(IpcChannel.rpcConnect);
      assert.isDefined(connect, "RPC connect handler was not registered");

      const resolved = yield* invoke(connect, { sender }, 1);

      assert.doesNotThrow(() => structuredClone(resolved));
    }),
  );

  it.effect("replaces a renderer's socket when it connects again", () =>
    Effect.gen(function* () {
      const socketPath = yield* temporarySocketPath("daemon.sock");
      const frames = new EventEmitter();
      const server = yield* scopedServer((socket) =>
        socket.on("data", (frame) => frames.emit("frame", { frame, socket })),
      );
      yield* listen(server, socketPath);
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();

      registerIpc(deps(socketPath, runtime));
      const connect = ipc.handlers.get(IpcChannel.rpcConnect);
      const send = ipc.listeners.get(IpcChannel.rpcSend);
      assert.isDefined(connect, "RPC connect handler was not registered");
      assert.isDefined(send, "RPC send listener was not registered");

      yield* invoke(connect, { sender }, 1);
      const firstReceived = once(frames, "frame");
      send({ sender }, "first");
      const [firstEvent] = yield* Effect.promise(() => firstReceived);
      assert.instanceOf(firstEvent?.socket, net.Socket, "First frame did not identify its socket");
      const firstClosed = once(firstEvent.socket, "close");
      yield* invoke(connect, { sender }, 2);
      yield* Effect.promise(() => firstClosed);
      const replacementReceived = once(frames, "frame");
      send({ sender }, "replacement");

      const [replacementEvent] = yield* Effect.promise(() => replacementReceived);
      assert.isTrue(Buffer.isBuffer(replacementEvent?.frame), "Replacement frame was not received");
      assert.strictEqual(replacementEvent.frame.toString(), "replacement");
      assert.notStrictEqual(replacementEvent.socket, firstEvent.socket);
      assert.isTrue(firstEvent.socket.destroyed);
    }),
  );

  it.effect("closes a renderer's socket before its reconnect", () =>
    Effect.gen(function* () {
      const socketPath = yield* temporarySocketPath("daemon.sock");
      const accepted = Promise.withResolvers<net.Socket>();
      const server = yield* scopedServer((socket) => accepted.resolve(socket));
      yield* listen(server, socketPath);
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();

      registerIpc(deps(socketPath, runtime));
      const connect = ipc.handlers.get(IpcChannel.rpcConnect);
      const disconnect = ipc.handlers.get(IpcChannel.rpcDisconnect);
      assert.isDefined(connect, "RPC connect handler was not registered");
      assert.isDefined(disconnect, "RPC disconnect handler was not registered");

      yield* invoke(connect, { sender }, 1);
      const socket = yield* Effect.promise(() => accepted.promise);
      const closed = once(socket, "close");
      yield* invoke(disconnect, { sender });
      yield* Effect.promise(() => closed);

      assert.isTrue(socket.destroyed);
    }),
  );

  it.effect("interrupts a pending connection when the renderer is destroyed", () =>
    Effect.gen(function* () {
      const socketPath = yield* temporarySocketPath("missing.sock");
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();

      registerIpc(deps(socketPath, runtime));
      const connect = ipc.handlers.get(IpcChannel.rpcConnect);
      assert.isDefined(connect, "RPC connect handler was not registered");

      const pending = connect({ sender }, 1);
      yield* Effect.yieldNow;
      assert.strictEqual(sender.listenerCount("destroyed"), 1);
      sender.emit("destroyed");

      assert.include(yield* rejectionMessage(pending), "All fibers interrupted without error");
    }),
  );

  it.effect("drops renderer frames until its daemon connection is ready", () =>
    Effect.gen(function* () {
      const socketPath = yield* temporarySocketPath("daemon.sock");
      const accepted = Promise.withResolvers<net.Socket>();
      const received = Promise.withResolvers<string>();
      const server = yield* scopedServer((socket) => {
        accepted.resolve(socket);
        socket.once("data", (chunk) => received.resolve(chunk.toString()));
      });
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();

      registerIpc(deps(socketPath, runtime));
      const connect = ipc.handlers.get(IpcChannel.rpcConnect);
      const send = ipc.listeners.get(IpcChannel.rpcSend);
      assert.isDefined(connect, "RPC connect handler was not registered");
      assert.isDefined(send, "RPC send listener was not registered");

      const pending = connect({ sender }, 1);
      send({ sender }, "early");
      yield* listen(server, socketPath);
      yield* Effect.promise(() => Promise.resolve(pending));
      yield* Effect.promise(() => accepted.promise);
      send({ sender }, "ready");

      assert.strictEqual(yield* Effect.promise(() => received.promise), "ready");
    }),
  );

  it.effect("rejects notification writes from an untrusted renderer", () =>
    Effect.gen(function* () {
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();
      notifications.sync.mockClear();

      const baseDeps = deps("/tmp/test.sock", runtime);
      registerIpc({ ...baseDeps, isTrustedSender: () => false });
      const sync = ipc.handlers.get(IpcChannel.syncDesktopNotifications);
      assert.isDefined(sync, "Notification sync handler was not registered");

      yield* invoke(sync, { sender }, [
        { id: "issue:acme:818", focus: "issue:acme:818", title: "Needs you", body: "Review" },
      ]);

      assert.isEmpty(notifications.sync.mock.calls);
    }),
  );

  it.effect("opens no folder dialog for an untrusted renderer", () =>
    Effect.gen(function* () {
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();
      chooseFolder.mockClear();

      const baseDeps = deps("/tmp/test.sock", runtime);
      registerIpc({ ...baseDeps, isTrustedSender: () => false });
      const choose = ipc.handlers.get(IpcChannel.chooseFolder);
      assert.isDefined(choose, "Folder handler was not registered");

      assert.isNull(yield* invoke(choose, { sender }));
      assert.isEmpty(chooseFolder.mock.calls);
    }),
  );

  it.effect("forwards bounded notification requests from the trusted renderer", () =>
    Effect.gen(function* () {
      const runtime = yield* makeRuntime();
      const sender = new FakeSender();
      notifications.enable.mockClear();
      notifications.sync.mockClear();

      registerIpc(deps("/tmp/test.sock", runtime));
      const enable = ipc.handlers.get(IpcChannel.enableDesktopNotifications);
      const sync = ipc.handlers.get(IpcChannel.syncDesktopNotifications);
      assert.isDefined(enable, "Notification enable handler was not registered");
      assert.isDefined(sync, "Notification sync handler was not registered");
      const request = {
        id: "issue:acme:818",
        focus: "issue:acme:818",
        title: "Needs you",
        body: "Review",
      };

      yield* invoke(enable, { sender });
      yield* invoke(sync, { sender }, [request, { ...request, id: "x".repeat(65) }]);

      assert.lengthOf(notifications.enable.mock.calls, 1);
      assert.deepInclude(notifications.sync.mock.calls, [[request]]);
    }),
  );
});
