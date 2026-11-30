import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";

import { localStorageRuntime } from "./local-storage-runtime";

export const dismissedHarnessAlertsAtom = Atom.kvs({
  runtime: localStorageRuntime,
  key: "harness-alerts",
  schema: Schema.Record(Schema.String, Schema.String),
  defaultValue: () => ({}),
});
