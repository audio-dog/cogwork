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

  const holdQuitUntilShutdown = (event: Event) => {
    if (state.permitted) return;
    event.preventDefault();
    state.shutdown ??= shutdown().then(resume, resume);
  };

  app.on("will-quit", holdQuitUntilShutdown);
};
