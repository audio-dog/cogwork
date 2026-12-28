import { ability } from "../ability.mjs";

/**
 * @typedef {object} WindowFocusOptions
 * @property {boolean} [focused] Tells if the window has the focus at each start of the app of the instance, from the
 *   first script of the page. With no option it is true. With `false` the window has no focus until
 *   `cogwork.focusWindow()`, and again after each start.
 */

/**
 * The fixture replaces the focus that the app reads: `document.hasFocus()` with the events `focus` and `blur` of
 * `window`, and in the main process `isFocused()` and the events of the window, `BrowserWindow.getFocusedWindow()`,
 * and `browser-window-focus` and `browser-window-blur` of the app. No other app gets the focus. It works the same in a
 * live run.
 *
 * Only the two verbs and a start of the app change this focus. A click, `window.focus()` of the app, a reload of the
 * page, `cogwork.closeWindow()` and an act of the person in a different app do not. So call `cogwork.blurWindow()`
 * for a hidden window that must have no focus. The page stays visible, and the element with the focus in the page
 * keeps it and gets no event.
 *
 * @typedef {object} WindowFocusVerbs
 * @property {() => Promise<void>} blurWindow Takes the focus from the window, as a different app does, and ends when
 *   the window and the main process have the state and got the event. It does nothing for a window with no focus, and
 *   it rejects while the app does not run.
 * @property {() => Promise<void>} focusWindow The same, to give the focus back.
 */

const states = new WeakMap();

// Playwright sends the text of the next four functions to a different process, so they can use nothing outside them.
const replaceFocusOfMainProcess = ({ BrowserWindow }, focused) => {
  const { emit } = BrowserWindow.prototype;
  globalThis.cogworkFocus = { focused, emit };
  Object.assign(BrowserWindow.prototype, {
    isFocused: () => globalThis.cogworkFocus.focused,
    // Electron sends its own events through this function too.
    emit(event, ...args) {
      if (event === "focus" || event === "blur") return false;
      return emit.call(this, event, ...args);
    },
  });
  BrowserWindow.getFocusedWindow = () =>
    BrowserWindow.getAllWindows().find((window) => window.isFocused()) ?? null;
};

const changeFocusOfMainProcess = (browserWindow, focused) => {
  globalThis.cogworkFocus.focused = focused;
  // Electron then sends `browser-window-focus` or `browser-window-blur` of the app itself.
  globalThis.cogworkFocus.emit.call(browserWindow, focused ? "focus" : "blur", {});
};

const replaceFocusOfPage = (focused) => {
  globalThis.cogworkFocused = focused;
  Document.prototype.hasFocus = () => globalThis.cogworkFocused;
  const dropEventOfChromium = (event) => {
    if (event.isTrusted && event.target === globalThis.window) event.stopImmediatePropagation();
  };
  for (const name of ["focus", "blur"]) globalThis.addEventListener(name, dropEventOfChromium, true);
};

const changeFocusOfPage = (focused) => {
  globalThis.cogworkFocused = focused;
  globalThis.dispatchEvent(new FocusEvent(focused ? "focus" : "blur"));
};

const changeFocus = async ({ app, window, instance }, focused) => {
  const state = states.get(instance);
  if (state.focused === focused) return;
  state.focused = focused;
  const browserWindow = await app.browserWindow(window);
  await browserWindow.evaluate(changeFocusOfMainProcess, focused);
  // A reload runs the script again, so the script must have the present state.
  const earlier = state.pageScript;
  state.pageScript = await window.addInitScript(replaceFocusOfPage, focused);
  await earlier.dispose();
  await window.evaluate(changeFocusOfPage, focused);
};

export default ability({
  onStart: async (app, { instance, options }) => {
    const { focused = true } = /** @type {WindowFocusOptions} */ (options);
    states.set(instance, { focused });
    await app.evaluate(replaceFocusOfMainProcess, focused);
  },
  onWindow: async (window, { instance }) => {
    const state = states.get(instance);
    state.pageScript = await window.addInitScript(replaceFocusOfPage, state.focused);
  },
  verbs: (context) => ({
    blurWindow: async () => changeFocus(context, false),
    focusWindow: async () => changeFocus(context, true),
  }),
});
