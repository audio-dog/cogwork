import { performance } from "node:perf_hooks";

import type { LogStore } from "@tanstack/ai-persistence";

export interface StoreCall {
  readonly method: "append" | "putSnapshot" | "getSnapshot" | "read" | "deleteLog";
  readonly logId: string;
  readonly startedAt: number;
  readonly millis: number;
  /** The JSON bytes of the records of an `append`. The caller reads the size of a snapshot from the store. */
  bytes: number;
  readonly records: number;
}

const jsonBytes = (value: unknown) => Buffer.byteLength(JSON.stringify(value) ?? "", "utf8");

/**
 * A `LogStore` that records the time of each call that the measurement reads. The time is what the
 * host waits: from the call to the settled promise. Only `append` gets a size here, because a
 * `JSON.stringify` of a snapshot or of a page of records would add to the time that is measured.
 */
export function recordingStore(store: LogStore) {
  const calls: Array<StoreCall> = [];
  const timed = async <A>(
    call: Pick<StoreCall, "method" | "logId"> & { readonly bytes?: number; readonly records?: number },
    run: () => Promise<A>,
    recordsOf?: (result: A) => number,
  ) => {
    const startedAt = performance.now();
    const result = await run();
    const millis = performance.now() - startedAt;
    const records = recordsOf?.(result) ?? call.records ?? 0;
    calls.push({
      method: call.method,
      logId: call.logId,
      startedAt,
      millis,
      bytes: call.bytes ?? 0,
      records,
    });
    return result;
  };
  const recording: LogStore = {
    ...store,
    append: (batch) =>
      timed(
        {
          method: "append",
          logId: batch.logId,
          bytes: batch.records.reduce((total, record) => total + jsonBytes(record), 0),
          records: batch.records.length,
        },
        () => store.append(batch),
      ),
    putSnapshot: (snapshot) =>
      timed({ method: "putSnapshot", logId: snapshot.logId, records: 1 }, () => store.putSnapshot(snapshot)),
    getSnapshot: (query) =>
      timed(
        { method: "getSnapshot", logId: query.logId },
        () => store.getSnapshot(query),
        (snapshot) => (snapshot === null ? 0 : 1),
      ),
    read: (query) =>
      timed(
        { method: "read", logId: query.logId },
        () => store.read(query),
        (entries) => entries.length,
      ),
    deleteLog: (target) => timed({ method: "deleteLog", logId: target.logId }, () => store.deleteLog(target)),
  };
  return { store: recording, calls };
}

export function percentile(sorted: ReadonlyArray<number>, fraction: number) {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)] ?? 0;
}

export const round = (value: number, digits = 2) => Number(value.toFixed(digits));

export function summarize(values: ReadonlyArray<number>) {
  const sorted = values.toSorted((left, right) => left - right);
  return {
    count: sorted.length,
    p50: round(percentile(sorted, 0.5)),
    p95: round(percentile(sorted, 0.95)),
    p99: round(percentile(sorted, 0.99)),
    max: round(sorted.at(-1) ?? 0),
  };
}

export interface Stall {
  readonly endedAt: number;
  readonly millis: number;
}

export interface Interval {
  readonly cause: string;
  readonly startedAt: number;
  readonly endedAt: number;
}

const reportedStallMillis = 20;

/**
 * The delay of the event loop: how late a timer of 1 ms fires. `monitorEventLoopDelay` of Node does
 * not see a stall that starts before its first sample, so a timer measures it here.
 */
export function eventLoopProbe() {
  const delays: Array<number> = [];
  const stalls: Array<Stall> = [];
  const tick = { last: performance.now() };
  const sample = () => {
    const now = performance.now();
    const millis = Math.max(0, now - tick.last - 1);
    delays.push(millis);
    if (millis > reportedStallMillis) stalls.push({ endedAt: now, millis });
    tick.last = now;
  };
  const timer = setInterval(sample, 1);
  return {
    // The last sample counts the time since the last tick: work that ends with no turn of the event
    // loop is one stall, and no tick saw it.
    stop: () => {
      clearInterval(timer);
      sample();
      const sorted = delays.toSorted((left, right) => left - right);
      return {
        summary: {
          delayP50: round(percentile(sorted, 0.5)),
          delayP99: round(percentile(sorted, 0.99)),
          delayMax: round(sorted.at(-1) ?? 0),
          stallsOver50: sorted.filter((delay) => delay > 50).length,
        },
        stalls,
      };
    },
  };
}

const overlaps = (stall: Stall, interval: Interval) =>
  stall.endedAt - stall.millis - 1 <= interval.endedAt && interval.startedAt <= stall.endedAt;

/** The stalls of more than 20 ms, for each cause: a stall has the cause of the interval that it overlaps. */
export function stallsByCause(stalls: ReadonlyArray<Stall>, intervals: ReadonlyArray<Interval>) {
  const causes = new Map<string, Array<number>>();
  for (const stall of stalls) {
    const cause = intervals.find((interval) => overlaps(stall, interval))?.cause ?? "other";
    causes.set(cause, [...(causes.get(cause) ?? []), stall.millis]);
  }
  return Object.fromEntries(
    [...causes].map(([cause, millis]) => [
      cause,
      {
        count: millis.length,
        over50: millis.filter((each) => each > 50).length,
        max: round(Math.max(...millis)),
      },
    ]),
  );
}

export const intervalOf = (cause: string, call: StoreCall): Interval => ({
  cause,
  startedAt: call.startedAt,
  endedAt: call.startedAt + call.millis,
});
