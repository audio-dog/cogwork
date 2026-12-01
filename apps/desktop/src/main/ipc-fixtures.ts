import { EventEmitter } from "node:events";

import { Effect, Layer, ManagedRuntime, SubscriptionRef } from "effect";
import type { WebContents } from "electron";
import { vi } from "vitest";

import type { EngineStatus } from "../shared/ipc";
import type { DesktopNotifications } from "./desktop-notifications";
import { EngineSupervisor, type EngineSupervisorService } from "./engine-supervisor";
import type { IpcDeps } from "./ipc";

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

export const captureMainProfile = () => Effect.succeed("/diagnostics/main.heapsnapshot");

export const makeRuntime = () => ManagedRuntime.make(Layer.succeed(EngineSupervisor, supervisor));

export const notifications = {
  enable: vi.fn<DesktopNotifications["enable"]>(async () => ({ _tag: "ready" })),
  sync: vi.fn<DesktopNotifications["sync"]>(async () => ({ _tag: "ready" })),
  getStatus: vi.fn<DesktopNotifications["getStatus"]>(() => ({ _tag: "inactive" })),
  takeNavigation: vi.fn<DesktopNotifications["takeNavigation"]>(() => null),
  openSettings: vi.fn<DesktopNotifications["openSettings"]>(async () => true),
  openUrl: vi.fn<DesktopNotifications["openUrl"]>(),
  closeAll: vi.fn<DesktopNotifications["closeAll"]>(),
};

export const chooseFolder = vi.fn<IpcDeps["chooseFolder"]>(async () => "/Users/taylor/sites/cogwork");

export const deps = (socketPath: string, runtime: ReturnType<typeof makeRuntime>) => ({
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
