import { useAtomValue } from "@effect/atom-react";
import * as DateTime from "effect/DateTime";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import * as Atom from "effect/reactivity/Atom";
import * as Stream from "effect/Stream";

const currentMillis = () => DateTime.nowUnsafe().epochMilliseconds;

const nowAtom = Atom.family((intervalMs: number) =>
  Atom.make(Stream.tick(intervalMs).pipe(Stream.map(currentMillis))),
);

/**
 * A wall-clock that re-renders on a fixed cadence, so live durations (elapsed
 * time on a running run) keep ticking without a per-component `setInterval`.
 */
export function useNow(intervalMs = 1000): number {
  return AsyncResult.getOrElse(useAtomValue(nowAtom(intervalMs)), currentMillis);
}
