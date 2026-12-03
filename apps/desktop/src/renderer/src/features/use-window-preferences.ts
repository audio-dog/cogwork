import { useAtom } from "@effect/atom-react";
import * as Option from "effect/Option";
import * as Atom from "effect/reactivity/Atom";

import type { WindowPreferences } from "../../../shared/ipc";

const writes = { current: Promise.resolve() };

const loadWindowPreferences = (get: Atom.AtomContext): Option.Option<WindowPreferences> => {
  void window.cogwork.getWindowPreferences().then((loaded) => get.setSelf(Option.some(loaded)));
  return Option.none();
};

const windowPreferencesAtom = Atom.keepAlive(
  Atom.writable(loadWindowPreferences, (ctx, saved: WindowPreferences) => ctx.setSelf(Option.some(saved))),
);

const persistPreferences = (next: Partial<WindowPreferences>) => {
  const write = writes.current.then(() => window.cogwork.setWindowPreferences(next));
  writes.current = write.then(
    () => undefined,
    () => undefined,
  );
  return write;
};

export function useWindowPreferences() {
  const [loaded, savePreferences] = useAtom(windowPreferencesAtom);
  const preferences = Option.getOrNull(loaded);

  const setPreferences = (next: Partial<WindowPreferences>) => {
    if (!preferences) return Promise.reject(new Error("Desktop preferences are not loaded"));
    return persistPreferences(next).then(savePreferences);
  };

  return {
    preferences,
    setCloseToHide: (closeToHide: boolean) => setPreferences({ closeToHide }),
    setProfiling: (profiling: boolean) => setPreferences({ profiling }),
  };
}
