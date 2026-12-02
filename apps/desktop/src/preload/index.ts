import type { RendererProcessHealthSample } from "@cogwork/contracts";
import { electronAPI } from "@electron-toolkit/preload";
import * as Clock from "effect/Clock";
import * as Console from "effect/Console";
import * as Effect from "effect/Effect";
import * as Result from "effect/Result";
import { contextBridge, ipcRenderer } from "electron";

import { type CogworkBridge, IpcChannel } from "../shared/ipc";
import { kibibytesToBytes } from "../shared/process-health";

const subscribe = <T>(channel: string, listener: (value: T) => void) => {
  const handler = (_event: Electron.IpcRendererEvent, value: T) => listener(value);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
};

const bridge: CogworkBridge = {
  getEngineStatus: () => ipcRenderer.invoke(IpcChannel.getEngineStatus),
  setEngineEnabled: (enabled) => ipcRenderer.invoke(IpcChannel.setEngineEnabled, enabled),
  onEngineStatus: (listener) => subscribe(IpcChannel.engineStatusChanged, listener),
  onSystemResume: (listener) => subscribe(IpcChannel.systemResumed, listener),
  getWindowPreferences: () => ipcRenderer.invoke(IpcChannel.getWindowPreferences),
  getProcessHealth: () =>
    Effect.gen(function* () {
      const [main, memory] = yield* Effect.all(
        [
          Effect.promise(() => ipcRenderer.invoke(IpcChannel.getMainProcessHealth)),
          Effect.promise(() => process.getProcessMemoryInfo()),
        ],
        { concurrency: "unbounded" },
      );
      const sampledAtMillis = yield* Clock.currentTimeMillis;
      const heap = process.getHeapStatistics();
      return [
        main,
        {
          process: "renderer",
          sampledAtMillis,
          heapUsedBytes: kibibytesToBytes(heap.usedHeapSize),
          heapLimitBytes: kibibytesToBytes(heap.heapSizeLimit),
          privateBytes: kibibytesToBytes(memory.private),
        } satisfies RendererProcessHealthSample,
      ];
    }).pipe(Effect.runPromise),
  setWindowPreferences: (preferences) => ipcRenderer.invoke(IpcChannel.setWindowPreferences, preferences),
  captureProcessProfile: (capture) => ipcRenderer.invoke(IpcChannel.captureProcessProfile, capture),
  chooseFolder: () => ipcRenderer.invoke(IpcChannel.chooseFolder),
  notifications: {
    enable: () => ipcRenderer.invoke(IpcChannel.enableDesktopNotifications),
    sync: (requests) => ipcRenderer.invoke(IpcChannel.syncDesktopNotifications, requests),
    getStatus: () => ipcRenderer.invoke(IpcChannel.getDesktopNotificationStatus),
    onStatus: (listener) => subscribe(IpcChannel.desktopNotificationStatusChanged, listener),
    onNavigation: (listener) => subscribe(IpcChannel.desktopNotificationNavigation, listener),
    takeNavigation: () => ipcRenderer.invoke(IpcChannel.takeDesktopNotificationNavigation),
    openSettings: () => ipcRenderer.invoke(IpcChannel.openNotificationSettings),
  },
  rpc: {
    connect: (sessionId) => ipcRenderer.invoke(IpcChannel.rpcConnect, sessionId),
    disconnect: () => ipcRenderer.invoke(IpcChannel.rpcDisconnect),
    send: (frame) => ipcRenderer.send(IpcChannel.rpcSend, frame),
    onData: (listener) => subscribe(IpcChannel.rpcData, listener),
    onClosed: (listener) => subscribe(IpcChannel.rpcClosed, listener),
  },
  reportError: (report) => ipcRenderer.send(IpcChannel.rendererError, report),
};

const exposeInMainWorld = () => {
  contextBridge.exposeInMainWorld("electron", electronAPI);
  contextBridge.exposeInMainWorld("cogwork", bridge);
};

if (process.contextIsolated) {
  const exposed = Result.try(exposeInMainWorld);
  if (Result.isFailure(exposed)) Effect.runSync(Console.error(exposed.failure));
} else {
  // @ts-expect-error (define in dts)
  window.electron = electronAPI;
  // @ts-expect-error (define in dts)
  window.cogwork = bridge;
}
