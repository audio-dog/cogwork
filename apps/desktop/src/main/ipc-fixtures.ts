import { EventEmitter } from "node:events";
import * as net from "node:net";

import { Cause, Effect, FileSystem, Layer, ManagedRuntime, Path, SubscriptionRef } from "effect";
import type { WebContents } from "electron";
import { vi } from "vitest";

import type { EngineStatus } from "../shared/ipc";
import type { DesktopNotifications } from "./desktop-notifications";
import { EngineSupervisor, type EngineSupervisorService } from "./engine-supervisor";
import type { IpcDeps } from "./ipc";

export type IpcHandler = (...args: readonly unknown[]) => unknown;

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
  set: (preferences: { readonly closeToHide?: boolean; readonly profiling?: boolean }) => ({
    closeToHide: preferences.closeToHide ?? true,
    profiling: preferences.profiling ?? false,
  }),
};

export const captureMainProfile = () => Effect.succeed("/diagnostics/main.heapsnapshot");

export const runtimeFor = (service: EngineSupervisorService) =>
  Effect.acquireRelease(
    Effect.sync(() => ManagedRuntime.make(Layer.succeed(EngineSupervisor, service))),
    (runtime) => Effect.promise(() => runtime.dispose()),
  );

export const makeRuntime = () => runtimeFor(supervisor);

export const notifications = {
  enable: vi.fn<DesktopNotifications["enable"]>(() => Promise.resolve({ _tag: "ready" })),
  sync: vi.fn<DesktopNotifications["sync"]>(() => Promise.resolve({ _tag: "ready" })),
  getStatus: vi.fn<DesktopNotifications["getStatus"]>(() => ({ _tag: "inactive" })),
  takeNavigation: vi.fn<DesktopNotifications["takeNavigation"]>(() => null),
  openSettings: vi.fn<DesktopNotifications["openSettings"]>(() => Promise.resolve(true)),
  openUrl: vi.fn<DesktopNotifications["openUrl"]>(),
  closeAll: vi.fn<DesktopNotifications["closeAll"]>(),
};

export const chooseFolder = vi.fn<IpcDeps["chooseFolder"]>(() =>
  Promise.resolve("/Users/taylor/sites/cogwork"),
);

export const deps = (socketPath: string, runtime: IpcDeps["runtime"]) => ({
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

export const temporarySocketPath = (name: string) =>
  Effect.gen(function* () {
    const fileSystem = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const directory = yield* fileSystem.makeTempDirectoryScoped({ prefix: "cf-ipc-" });
    return path.join(directory, name);
  });

export const scopedServer = (onConnection?: (socket: net.Socket) => void) =>
  Effect.acquireRelease(
    Effect.sync(() => net.createServer(onConnection)),
    (server) =>
      Effect.callback<void>((resume) => {
        server.close(() => resume(Effect.void));
      }),
  );

export const listen = (server: net.Server, socketPath: string) =>
  Effect.callback<void>((resume) => {
    server.listen(socketPath, () => resume(Effect.void));
  });

export const invoke = (handler: IpcHandler, ...args: readonly unknown[]) =>
  Effect.promise(() => Promise.resolve(handler(...args)));

export const rejectionMessage = (pending: unknown) =>
  Effect.promise(() => Promise.resolve(pending)).pipe(
    Effect.matchCause({
      onFailure: (cause) => String(Cause.squash(cause)),
      onSuccess: () => "the IPC call resolved",
    }),
  );
