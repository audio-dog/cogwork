import { Effect, Layer, ManagedRuntime, SubscriptionRef } from "effect";
import { afterEach, expect, it, vi } from "vitest";

import { type EngineStatus, IpcChannel, type WindowPreferences } from "../shared/ipc";
import { EngineSupervisor } from "./engine-supervisor";
import type { mainLogger, rendererLogger } from "./logger";
import type { WindowPreferencesStoreService } from "./window-preferences";

type IpcHandler = (...args: readonly unknown[]) => unknown;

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
import { deps, FakeSender, makeRuntime, supervisor, windowPreferences } from "./ipc-fixtures";

afterEach(() => {
  ipc.handlers.clear();
  ipc.listeners.clear();
});

it("persists profiling through the shared desktop preferences", async () => {
  const ownedSupervisor = {
    ...supervisor,
    status: Effect.runSync(SubscriptionRef.make<EngineStatus>("running")),
  };
  const runtime = ManagedRuntime.make(Layer.succeed(EngineSupervisor, ownedSupervisor));
  const set = vi.fn<WindowPreferencesStoreService["set"]>((preferences) =>
    Effect.succeed({
      closeToHide: true,
      profiling: preferences.profiling ?? false,
    }),
  );
  const sender = new FakeSender();

  try {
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

    expect(await update({ sender }, { profiling: true })).toEqual({
      closeToHide: true,
      profiling: true,
    });
    expect(set).toHaveBeenCalledWith({ profiling: true });
  } finally {
    await runtime.dispose();
  }
});

it("restores profiling preferences when the engine restart fails", async () => {
  const failedSupervisor = {
    ...supervisor,
    status: Effect.runSync(SubscriptionRef.make<EngineStatus>("running")),
    start: Effect.die("restart failed"),
  };
  const runtime = ManagedRuntime.make(Layer.succeed(EngineSupervisor, failedSupervisor));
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

  try {
    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      supervisor: failedSupervisor,
      windowPreferences: { get: () => cache.current, set },
    });
    const update = ipc.handlers.get(IpcChannel.setWindowPreferences);
    if (!update) throw new Error("Window preferences handler was not registered");

    await expect(update({ sender }, { profiling: true })).rejects.toThrow("restart failed");
    expect(cache.current).toEqual({ closeToHide: true, profiling: false });
    expect(set).toHaveBeenLastCalledWith({ closeToHide: true, profiling: false });
  } finally {
    await runtime.dispose();
  }
});

it("rejects profiling for an adopted standalone daemon", async () => {
  const runtime = makeRuntime();
  const sender = new FakeSender();

  try {
    registerIpc(deps("/tmp/test.sock", runtime));
    const update = ipc.handlers.get(IpcChannel.setWindowPreferences);
    if (!update) throw new Error("Window preferences handler was not registered");

    await expect(update({ sender }, { profiling: true })).rejects.toThrow(
      "Stop the standalone daemon before enabling profiling",
    );
  } finally {
    await runtime.dispose();
  }
});

it("leaves an adopted standalone daemon alone when profiling is disabled", async () => {
  const start = vi.fn<() => void>();
  const stop = vi.fn<() => void>();
  const adoptedSupervisor = {
    ...supervisor,
    status: Effect.runSync(SubscriptionRef.make<EngineStatus>("adopted")),
    start: Effect.sync(start),
    stop: Effect.sync(stop),
  };
  const runtime = ManagedRuntime.make(Layer.succeed(EngineSupervisor, adoptedSupervisor));
  const sender = new FakeSender();

  try {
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

    expect(await update({ sender }, { profiling: false })).toEqual({
      closeToHide: true,
      profiling: false,
    });
    expect(stop).not.toHaveBeenCalled();
    expect(start).not.toHaveBeenCalled();
  } finally {
    await runtime.dispose();
  }
});

it("captures profiles from the main process and owned daemon", async () => {
  const runtime = makeRuntime();
  const sender = new FakeSender();
  const profilingPreferences = {
    ...windowPreferences,
    get: () => ({ closeToHide: true, profiling: true }),
  };

  try {
    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: profilingPreferences,
    });
    const captureMain = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!captureMain) throw new Error("Process profile handler was not registered");

    await expect(captureMain({ sender }, { _tag: "MainHeapSnapshot" })).resolves.toBe(
      "/diagnostics/main.heapsnapshot",
    );

    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: profilingPreferences,
    });
    const captureEngine = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!captureEngine) throw new Error("Process profile handler was not registered");
    await expect(captureEngine({ sender }, { _tag: "DaemonHeapSnapshot" })).resolves.toBe(
      "/diagnostics/engine.heapsnapshot",
    );
  } finally {
    await runtime.dispose();
  }
});

it("rejects rapid repeated profile captures", async () => {
  const runtime = makeRuntime();
  const sender = new FakeSender();

  try {
    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: {
        ...windowPreferences,
        get: () => ({ closeToHide: true, profiling: true }),
      },
    });
    const capture = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!capture) throw new Error("Process profile handler was not registered");

    await capture({ sender }, { _tag: "MainHeapSnapshot" });
    await expect(capture({ sender }, { _tag: "MainHeapSnapshot" })).rejects.toThrow(
      "Wait before starting another process profile",
    );
  } finally {
    await runtime.dispose();
  }
});

it("allows an immediate retry after a rejected profile capture", async () => {
  const runtime = makeRuntime();
  const sender = new FakeSender();
  const getPreferences = vi
    .fn<WindowPreferencesStoreService["get"]>()
    .mockReturnValueOnce({ closeToHide: true, profiling: false })
    .mockReturnValue({ closeToHide: true, profiling: true });

  try {
    registerIpc({
      ...deps("/tmp/test.sock", runtime),
      windowPreferences: { ...windowPreferences, get: getPreferences },
    });
    const capture = ipc.handlers.get(IpcChannel.captureProcessProfile);
    if (!capture) throw new Error("Process profile handler was not registered");

    await expect(capture({ sender }, { _tag: "MainHeapSnapshot" })).rejects.toThrow("Profiling is disabled");
    await expect(capture({ sender }, { _tag: "MainHeapSnapshot" })).resolves.toBe(
      "/diagnostics/main.heapsnapshot",
    );
  } finally {
    await runtime.dispose();
  }
});

it("rejects diagnostics from an untrusted renderer", async () => {
  const runtime = makeRuntime();
  const sender = new FakeSender();

  try {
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

    await expect(capture({ sender }, { _tag: "MainHeapSnapshot" })).rejects.toThrow(
      "Diagnostics are unavailable from this renderer",
    );
  } finally {
    await runtime.dispose();
  }
});
