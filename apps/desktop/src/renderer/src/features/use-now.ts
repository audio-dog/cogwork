import { useIntervalEffect } from "@react-hookz/web";
import * as DateTime from "effect/DateTime";
import { useState } from "react";

const nowMillis = () => DateTime.toEpochMillis(DateTime.nowUnsafe());

/**
 * A wall-clock that re-renders on a fixed cadence, so live durations (elapsed
 * time on a running run) keep ticking without a per-component `setInterval`.
 */
export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(nowMillis);
  useIntervalEffect(() => setNow(nowMillis()), intervalMs);
  return now;
}
