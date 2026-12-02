import type { Event } from "electron";

export interface QuitApp {
  on(event: "will-quit", listener: (event: Event) => void): void;
  quit(): void;
}

interface ShutdownGate {
  permitted: boolean;
  shutdown?: Promise<void>;
}

export const installShutdownBeforeQuit = (app: QuitApp, shutdown: () => Promise<void>) => {
  const state: ShutdownGate = { permitted: false };
  const resume = () => {
    state.permitted = true;
    app.quit();
  };

  app.on("will-quit", (event) => {
    if (state.permitted) return;
    event.preventDefault();
    if (state.shutdown) return;
    state.shutdown = shutdown().then(resume, resume);
  });
};
