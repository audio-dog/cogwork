import { assert, it } from "@effect/vitest";
import { Effect } from "effect";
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
