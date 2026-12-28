// `start-cogwork.mjs` gives this script to Electron with `-r`. The launch names `executablePath`, so
// Playwright does not load its own script that keeps `ready` back.
const { app, BrowserWindow } = require("electron");

const nativeReady = Promise.withResolvers();
const appReady = Promise.withResolvers();
const state = { ready: false };

const emit = app.emit.bind(app);
app.emit = (event, ...args) => {
  if (event !== "ready") return emit(event, ...args);
  nativeReady.resolve(args);
  return app.listenerCount("ready") > 0;
};
app.isReady = () => state.ready;
app.whenReady = () => appReady.promise;

const windowHolds = new WeakMap();

const holdOf = (window) => {
  const existing = windowHolds.get(window);
  if (existing !== undefined) return existing;
  const hold = Promise.withResolvers();
  windowHolds.set(window, hold);
  // Playwright does not report a window that has no page.
  window.webContents.loadURL("about:blank").catch(() => {});
  return hold;
};

for (const name of ["loadFile", "loadURL"]) {
  const load = BrowserWindow.prototype[name];
  BrowserWindow.prototype[name] = function (...args) {
    const loaded = holdOf(this).promise.then(() => load.apply(this, args));
    // Electron also handles the rejection of a load that its caller does not wait for.
    loaded.catch(() => {});
    return loaded;
  };
}

const readyToShow = new WeakMap();

app.on("browser-window-created", (_event, window) => {
  const ready = Promise.withResolvers();
  readyToShow.set(window, ready.promise);
  // The app shows its window at this event. The promise is a microtask, so the listener of the app ran before it.
  window.once("ready-to-show", () => ready.resolve());
});

globalThis.cogworkHold = {
  windowShown: (window) => readyToShow.get(window),
  releaseReady: () =>
    nativeReady.promise.then((args) => {
      state.ready = true;
      emit("ready", ...args);
      appReady.resolve();
    }),
  releaseWindow: (window) => windowHolds.get(window)?.resolve(),
};
