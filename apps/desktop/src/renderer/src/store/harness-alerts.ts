import * as KeyValueStore from "effect/persistence/KeyValueStore";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";

const localStorageRuntime = Atom.runtime(KeyValueStore.layerStorage(() => localStorage));

export const dismissedHarnessAlertsAtom = Atom.keepAlive(
  Atom.kvs({
    runtime: localStorageRuntime,
    key: "harness-alerts",
    schema: Schema.Record(Schema.String, Schema.String),
    defaultValue: () => ({}),
  }),
);
