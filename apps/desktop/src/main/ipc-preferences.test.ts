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
import { deps, FakeSender, makeRuntime, supervisor } from "./ipc-fixtures";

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
