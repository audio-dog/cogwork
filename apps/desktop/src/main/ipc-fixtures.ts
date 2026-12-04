import { EventEmitter } from "node:events";

import { Cause, Effect, Layer, ManagedRuntime, SubscriptionRef } from "effect";
import type { WebContents } from "electron";
import { vi } from "vitest";

import type { EngineStatus } from "../shared/ipc";
import { type DesktopNotifications, NotificationStatus } from "./desktop-notifications";
import { EngineSupervisor, type EngineSupervisorService } from "./engine-supervisor";
import type { IpcDeps, IpcListener, IpcRegistrar } from "./ipc";

export const ipc = {
  handlers: new Map<string, IpcListener>(),
  listeners: new Map<string, IpcListener>(),
};

const ipcMain: IpcRegistrar = {
  handle: (channel, handler) => {
    ipc.handlers.set(channel, handler);
  },
  on: (channel, listener) => {
    ipc.listeners.set(channel, listener);
  },
};

export class FakeSender extends EventEmitter {
  readonly id = 1;
  readonly send = vi.fn<WebContents["send"]>();

  isDestroyed() {
    return false;
  }
}

export const supervisor: EngineSupervisorService = {
  status: Effect.runSync(SubscriptionRef.make<EngineStatus>("adopted")),
  start: Effect.void,
  stop: Effect.void,
  captureProfile: () => Effect.succeed("/diagnostics/engine.heapsnapshot"),
};

export const windowPreferences = {
  get: () => ({ closeToHide: true, profiling: false }),
  set: (preferences: { readonly closeToHide?: boolean; readonly profiling?: boolean }) =>
    Effect.succeed({
      closeToHide: preferences.closeToHide ?? true,
      profiling: preferences.profiling ?? false,
    }),
};

const captureMainProfile = () => Effect.succeed("/diagnostics/main.heapsnapshot");

export const runtimeFor = Effect.fn("IpcFixtures.runtimeFor")(function* (service: EngineSupervisorService) {
  const runtime = ManagedRuntime.make(Layer.succeed(EngineSupervisor, service));
  yield* Effect.addFinalizer(() => runtime.disposeEffect);
  return runtime;
});

export const makeRuntime = () => runtimeFor(supervisor);

export const notifications = {
  enable: vi.fn<DesktopNotifications["enable"]>(() => Promise.resolve(NotificationStatus.ready())),
  sync: vi.fn<DesktopNotifications["sync"]>(() => Promise.resolve(NotificationStatus.ready())),
  getStatus: vi.fn<DesktopNotifications["getStatus"]>(() => NotificationStatus.inactive()),
  takeNavigation: vi.fn<DesktopNotifications["takeNavigation"]>(() => null),
  openSettings: vi.fn<DesktopNotifications["openSettings"]>(() => Promise.resolve(true)),
  openUrl: vi.fn<DesktopNotifications["openUrl"]>(),
  closeAll: vi.fn<DesktopNotifications["closeAll"]>(),
};

export const chooseFolder = vi.fn<IpcDeps["chooseFolder"]>(() =>
  Promise.resolve("/Users/taylor/sites/cogwork"),
);

export const deps = (socketPath: string, runtime: IpcDeps["runtime"]) => ({
  ipcMain,
  socketPath,
  supervisor,
  windowPreferences,
  diagnosticsDirectory: "/diagnostics",
  captureMainProfile,
  isTrustedSender: () => true,
  runtime,
  notifications,
  chooseFolder,
});

export const invoke = (handler: IpcListener, ...args: Parameters<IpcListener>) =>
  Effect.promise(() => Promise.resolve(handler(...args)));

export const rejectionMessage = (pending: ReturnType<IpcListener>) =>
  Effect.promise(() => Promise.resolve(pending)).pipe(
    Effect.matchCause({
      onFailure: (cause) => String(Cause.squash(cause)),
      onSuccess: () => "the IPC call resolved",
    }),
  );
