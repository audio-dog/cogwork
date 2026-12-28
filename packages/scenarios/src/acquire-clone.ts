import { Effect } from "effect";

import { startClone } from "./clone-probe.mjs";
import { waitUntil } from "./wait-until.mjs";

const start = (home: string, folder: string) => Effect.promise(() => startClone(home, folder));

export const acquireClone = (home: string, folder: string) =>
  Effect.acquireRelease(start(home, folder), ({ cancelGroup }) => Effect.sync(cancelGroup));

type Clone = Effect.Success<ReturnType<typeof acquireClone>>;

const percentOf = (output: string) => Number(/.*Receiving objects: +(\d+)%/s.exec(output)?.[1]);

/** Waits until the clone shows a percent of the objects, and gives it. */
export const receivedPercent = Effect.fn("receivedPercent")(function* ({ output }: Clone) {
  yield* Effect.promise(() =>
    waitUntil(() => percentOf(output()) > 0, "20 seconds", "The clone showed no percent"),
  );
  return percentOf(output());
});
