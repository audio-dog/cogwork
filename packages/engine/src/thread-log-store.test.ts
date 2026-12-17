import { afterAll } from "@effect/vitest";
import { defineAIPersistence } from "@tanstack/ai-persistence";
import { runPersistenceConformance } from "@tanstack/ai-persistence/testkit";
import * as Effect from "effect/Effect";
import * as ManagedRuntime from "effect/ManagedRuntime";

import { ThreadIndexStore } from "./thread-index-store";
import { ThreadLogStore } from "./thread-log-store";
import { threadStoreTestLayer, TwinThreadLogStore } from "./thread-store-fixtures";

const runtime = ManagedRuntime.make(threadStoreTestLayer);

afterAll(() => runtime.dispose());

runPersistenceConformance(
  "Control store",
  () =>
    runtime.runPromise(
      Effect.gen(function* () {
        const log = yield* ThreadLogStore;
        const sessions = yield* ThreadIndexStore;
        return defineAIPersistence({ stores: { log, sessions } });
      }),
    ),
  {
    skip: [
      "messages",
      "activities",
      "runs",
      "interrupts",
      "metadata",
      "generationRuns",
      "artifacts",
      "blobs",
    ],
    twin: (persistence) =>
      runtime.runPromise(
        Effect.map(TwinThreadLogStore, (log) =>
          defineAIPersistence({ stores: { ...persistence.stores, log } }),
        ),
      ),
  },
);
