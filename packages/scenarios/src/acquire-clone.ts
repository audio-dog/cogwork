import { Effect } from "effect";

import type { CommandHandle } from "./abilities/command.mjs";
import { startClone } from "./clone-probe.mjs";
import { waitUntil } from "./wait-until.mjs";

const start = (home: string, folder: string) => Effect.promise(() => startClone(home, folder));

export const acquireClone = (home: string, folder: string) =>
  Effect.acquireRelease(start(home, folder), ({ end }) => Effect.promise(end));

const percentOf = (output: string) => Number(/.*Receiving objects: +(\d+)%/s.exec(output)?.[1]);

export const receivedPercent = Effect.fn("receivedPercent")(function* ({ errors }: CommandHandle) {
  yield* Effect.promise(() =>
    waitUntil(() => percentOf(errors()) > 0, "20 seconds", "The clone showed no percent"),
  );
  return percentOf(errors());
});
