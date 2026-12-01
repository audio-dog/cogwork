import { EventEmitter, once } from "node:events";
import * as net from "node:net";

import { NodeServices } from "@effect/platform-node";
import { assert, layer } from "@effect/vitest";
import { Effect, FileSystem, Path } from "effect";
import { afterEach, vi } from "vitest";

import { IpcChannel } from "../shared/ipc";
import {
  chooseFolder,
  deps,
  FakeSender,
  type IpcHandler,
  invoke,
  makeRuntime,
  notifications,
  rejectionMessage,
} from "./ipc-fixtures";
import type { mainLogger, rendererLogger } from "./logger";

const ipc = vi.hoisted(() => ({
  handlers: new Map<string, IpcHandler>(),
  listeners: new Map<string, IpcHandler>(),
}));

vi.mock("electron", () => ({
  ipcMain: {
    handle: (channel: string, handler: IpcHandler) => ipc.handlers.set(channel, handler),
    on: (channel: string, listener: IpcHandler) => ipc.listeners.set(channel, listener),
  },
}));

vi.mock("./logger", () => ({
  mainLogger: { warn: vi.fn<typeof mainLogger.warn>() },
  rendererLogger: { error: vi.fn<typeof rendererLogger.error>() },
}));

import { registerIpc } from "./ipc";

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
  Effect.acquireRelease(
    Effect.sync(() => net.createServer(onConnection)),
    (server) =>
      Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      }),
  );

const listen = (server: net.Server, socketPath: string) =>
  Effect.callback<void>((resume) => {
    server.listen(socketPath, () => resume(Effect.void));
  });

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
      if (!connect) throw new Error("RPC connect handler was not registered");

      yield* invoke(connect, { sender }, 1);
      const socket = yield* Effect.promise(() => accepted.promise);
      sender.emit("destroyed");
      yield* Effect.promise(() => closed.promise);

      assert.isTrue(socket.destroyed);
    }),
  );

  // Real `ipcMain.handle` structured-clones the resolved value to send it to the renderer; the
  // mocked one above does not, so a non-cloneable value (an Effect port, a function) passes every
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
      if (!connect) throw new Error("RPC connect handler was not registered");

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
      if (!connect || !send) throw new Error("RPC handlers were not registered");

      yield* invoke(connect, { sender }, 1);
      const firstReceived = once(frames, "frame");
      send({ sender }, "first");
      const [firstEvent] = yield* Effect.promise(() => firstReceived);
      if (!firstEvent || !(firstEvent.socket instanceof net.Socket)) {
        throw new Error("First frame did not identify its socket");
      }
      const firstClosed = once(firstEvent.socket, "close");
      yield* invoke(connect, { sender }, 2);
      yield* Effect.promise(() => firstClosed);
      const replacementReceived = once(frames, "frame");
      send({ sender }, "replacement");

      const [replacementEvent] = yield* Effect.promise(() => replacementReceived);
      if (!replacementEvent || !Buffer.isBuffer(replacementEvent.frame)) {
        throw new Error("Replacement frame was not received");
      }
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
      if (!connect || !disconnect) throw new Error("RPC session handlers were not registered");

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
      if (!connect) throw new Error("RPC connect handler was not registered");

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
      if (!connect || !send) throw new Error("RPC handlers were not registered");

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

      registerIpc({ ...deps("/tmp/test.sock", runtime), isTrustedSender: () => false });
      const sync = ipc.handlers.get(IpcChannel.syncDesktopNotifications);
      if (!sync) throw new Error("Notification sync handler was not registered");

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

      registerIpc({ ...deps("/tmp/test.sock", runtime), isTrustedSender: () => false });
      const choose = ipc.handlers.get(IpcChannel.chooseFolder);
      if (!choose) throw new Error("Folder handler was not registered");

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
      if (!enable || !sync) throw new Error("Notification handlers were not registered");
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
