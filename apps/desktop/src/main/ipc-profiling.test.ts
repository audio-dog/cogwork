import { ProcessProfileCapture } from "@cogwork/process-diagnostics";
import { assert, it } from "@effect/vitest";
import { Effect, SubscriptionRef } from "effect";
import { afterEach, vi } from "vitest";

import { type EngineStatus, IpcChannel, type WindowPreferences } from "../shared/ipc";
import {
  deps,
  FakeSender,
  type IpcHandler,
  invoke,
  makeRuntime,
  rejectionMessage,
  runtimeFor,
  supervisor,
  windowPreferences,
} from "./ipc-fixtures";
import type { mainLogger, rendererLogger } from "./logger";
import type { WindowPreferencesStoreService } from "./window-preferences";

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

it.effect("persists profiling through the shared desktop preferences", () =>
  Effect.gen(function* () {
    const ownedSupervisor = {
      ...supervisor,
      status: yield* SubscriptionRef.make<EngineStatus>("running"),
    };
    const runtime = yield* runtimeFor(ownedSupervisor);
    const set = vi.fn<WindowPreferencesStoreService["set"]>((preferences) =>
      Effect.succeed({
        closeToHide: true,
        profiling: preferences.profiling ?? false,
      }),
    );
    const sender = new FakeSender();

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      supervisor: ownedSupervisor,
      windowPreferences: {
        get: () => ({ closeToHide: true, profiling: false }),
        set,
      },
    });
    const update = ipc.handlers.get(IpcChannel.setWindowPreferences);
    if (!update) throw new Error("Window preferences handler was not registered");

    assert.deepStrictEqual(yield* invoke(update, { sender }, { profiling: true }), {
      closeToHide: true,
      profiling: true,
    });
    assert.deepInclude(set.mock.calls, [{ profiling: true }]);
  }),
);

it.effect("restores profiling preferences when the engine restart fails", () =>
  Effect.gen(function* () {
    const failedSupervisor = {
      ...supervisor,
      status: yield* SubscriptionRef.make<EngineStatus>("running"),
      start: Effect.die("restart failed"),
    };
    const runtime = yield* runtimeFor(failedSupervisor);
    const cache: { current: WindowPreferences } = {
      current: { closeToHide: true, profiling: false },
    };
    const set = vi.fn<WindowPreferencesStoreService["set"]>((preferences) =>
      Effect.sync(() => {
        cache.current = { ...cache.current, ...preferences };
        return cache.current;
      }),
    );
    const sender = new FakeSender();

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      supervisor: failedSupervisor,
      windowPreferences: { get: () => cache.current, set },
    });
    const update = ipc.handlers.get(IpcChannel.setWindowPreferences);
    if (!update) throw new Error("Window preferences handler was not registered");

    assert.include(yield* rejectionMessage(update({ sender }, { profiling: true })), "restart failed");
    assert.deepStrictEqual(cache.current, { closeToHide: true, profiling: false });
    assert.deepStrictEqual(set.mock.lastCall, [{ closeToHide: true, profiling: false }]);
  }),
);

it.effect("rejects profiling for an adopted standalone daemon", () =>
  Effect.gen(function* () {
    const runtime = yield* makeRuntime();
    const sender = new FakeSender();

    registerIpc(deps("/tmp/test.sock", runtime));
    const update = ipc.handlers.get(IpcChannel.setWindowPreferences);
    if (!update) throw new Error("Window preferences handler was not registered");

    assert.include(
      yield* rejectionMessage(update({ sender }, { profiling: true })),
      "Stop the standalone daemon before enabling profiling",
    );
  }),
);

it.effect("leaves an adopted standalone daemon alone when profiling is disabled", () =>
  Effect.gen(function* () {
    const start = vi.fn<() => void>();
    const stop = vi.fn<() => void>();
    const adoptedSupervisor = {
      ...supervisor,
      status: yield* SubscriptionRef.make<EngineStatus>("adopted"),
      start: Effect.sync(start),
      stop: Effect.sync(stop),
    };
    const runtime = yield* runtimeFor(adoptedSupervisor);
    const sender = new FakeSender();

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      supervisor: adoptedSupervisor,
      windowPreferences: {
        get: () => ({ closeToHide: true, profiling: true }),
        set: (preferences: { readonly profiling?: boolean }) =>
          Effect.succeed({
            closeToHide: true,
            profiling: preferences.profiling ?? true,
          }),
      },
    });
    const update = ipc.handlers.get(IpcChannel.setWindowPreferences);
    if (!update) throw new Error("Window preferences handler was not registered");

    assert.deepStrictEqual(yield* invoke(update, { sender }, { profiling: false }), {
      closeToHide: true,
      profiling: false,
    });
    assert.isEmpty(stop.mock.calls);
    assert.isEmpty(start.mock.calls);
  }),
);

it.effect("captures profiles from the main process and owned daemon", () =>
  Effect.gen(function* () {
    const runtime = yield* makeRuntime();
    const sender = new FakeSender();
    const profilingPreferences = {
      ...windowPreferences,
      get: () => ({ closeToHide: true, profiling: true }),
    };

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: profilingPreferences,
    });
    const captureMain = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!captureMain) throw new Error("Process profile handler was not registered");

    assert.strictEqual(
      yield* invoke(captureMain, { sender }, ProcessProfileCapture.cases.MainHeapSnapshot.make({})),
      "/diagnostics/main.heapsnapshot",
    );

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: profilingPreferences,
    });
    const captureEngine = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!captureEngine) throw new Error("Process profile handler was not registered");
    assert.strictEqual(
      yield* invoke(captureEngine, { sender }, ProcessProfileCapture.cases.DaemonHeapSnapshot.make({})),
      "/diagnostics/engine.heapsnapshot",
    );
  }),
);

it.effect("rejects rapid repeated profile captures", () =>
  Effect.gen(function* () {
    const runtime = yield* makeRuntime();
    const sender = new FakeSender();

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: {
        ...windowPreferences,
        get: () => ({ closeToHide: true, profiling: true }),
      },
    });
    const capture = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!capture) throw new Error("Process profile handler was not registered");

    yield* invoke(capture, { sender }, ProcessProfileCapture.cases.MainHeapSnapshot.make({}));
    assert.include(
      yield* rejectionMessage(capture({ sender }, ProcessProfileCapture.cases.MainHeapSnapshot.make({}))),
      "Wait before starting another process profile",
    );
  }),
);

it.effect("allows an immediate retry after a rejected profile capture", () =>
  Effect.gen(function* () {
    const runtime = yield* makeRuntime();
    const sender = new FakeSender();
    const getPreferences = vi
      .fn<WindowPreferencesStoreService["get"]>()
      .mockReturnValueOnce({ closeToHide: true, profiling: false })
      .mockReturnValue({ closeToHide: true, profiling: true });

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: { ...windowPreferences, get: getPreferences },
    });
    const capture = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!capture) throw new Error("Process profile handler was not registered");

    assert.include(
      yield* rejectionMessage(capture({ sender }, ProcessProfileCapture.cases.MainHeapSnapshot.make({}))),
      "Profiling is disabled",
    );
    assert.strictEqual(
      yield* invoke(capture, { sender }, ProcessProfileCapture.cases.MainHeapSnapshot.make({})),
      "/diagnostics/main.heapsnapshot",
    );
  }),
);

it.effect("rejects diagnostics from an untrusted renderer", () =>
  Effect.gen(function* () {
    const runtime = yield* makeRuntime();
    const sender = new FakeSender();

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      isTrustedSender: () => false,
      windowPreferences: {
        ...windowPreferences,
        get: () => ({ closeToHide: true, profiling: true }),
      },
    });
    const capture = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!capture) throw new Error("Process profile handler was not registered");

    assert.include(
      yield* rejectionMessage(capture({ sender }, ProcessProfileCapture.cases.MainHeapSnapshot.make({}))),
      "Diagnostics are unavailable from this renderer",
    );
  }),
);
