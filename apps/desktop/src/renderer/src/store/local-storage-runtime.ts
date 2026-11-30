import * as KeyValueStore from "effect/persistence/KeyValueStore";
import * as Atom from "effect/reactivity/Atom";

export const localStorageRuntime = Atom.runtime(KeyValueStore.layerStorage(() => localStorage));
