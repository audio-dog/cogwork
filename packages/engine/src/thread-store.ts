// PROTOTYPE of wayfinder ticket #1728: the Thread store (ADR 0056). It gives the host of
// `@tanstack/ai-harness` its log and its thread index, through the `SqlClient` of the engine.

import * as Layer from "effect/Layer";

import * as ThreadIndexStore from "./thread-index-store";
import * as ThreadLogStore from "./thread-log-store";

export const layer = Layer.mergeAll(ThreadLogStore.layer, ThreadIndexStore.layer).pipe(
  Layer.provide(ThreadLogStore.listenersLayer),
);
