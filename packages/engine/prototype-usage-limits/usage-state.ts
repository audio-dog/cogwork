// PROTOTYPE for issue 1748, not for main.
//
// The usage state of one Harness account and one model (ADR 0069, HA-18 to
// HA-20). All times are milliseconds since the epoch.

/** One limit of an account, as the adapter of its Harness translated it. */
export type UsageWindow = {
  /** The name that the Harness gives the window. */
  readonly id: string;
  /** 0 to 100. Null when the Harness gives no number. */
  readonly usedPercent: number | null;
  /** Null when the Harness gives no reset time. */
  readonly resetsAt: number | null;
  /** The model family that the window is for. Null when it is for each model. */
  readonly family: string | null;
};

/** The last read of the limits of an account. */
export type AccountLimits =
  | { readonly _tag: "NotKnown" }
  | { readonly _tag: "Known"; readonly checkedAt: number; readonly windows: ReadonlyArray<UsageWindow> };

/** A turn that stopped with the limit signal of the Harness. */
export type LimitStop = {
  readonly at: number;
  /** Null when the Harness gives no reset time with the stop. */
  readonly resetsAt: number | null;
  /** The model family that the limit is for. Null when it is for each model. */
  readonly family: string | null;
};

export type UsageState =
  | { readonly _tag: "HasUsage" }
  | { readonly _tag: "NoUsageLeft"; readonly until: number }
  | { readonly _tag: "NotKnown" };

export type UsageStateInput = {
  readonly limits: AccountLimits;
  /** The family of the model, from the catalog of the Harness. Null when the model has none. */
  readonly modelFamily: string | null;
  readonly lastLimitStop: LimitStop | null;
  /** The end of the last turn that completed on this account and this model family. */
  readonly lastTurnCompletedAt: number | null;
  readonly now: number;
};

const appliesTo = (family: string | null, modelFamily: string | null) =>
  family === null || family === modelFamily;

const isFull = (window: UsageWindow) => window.usedPercent !== null && window.usedPercent >= 100;

const latest = (times: ReadonlyArray<number>) => times.reduce((left, right) => Math.max(left, right));

/**
 * The newest evidence decides. A turn that completed after a read or after a
 * limit stop shows usage. A read after a limit stop that finds no full window
 * shows usage. A full window or a limit stop with no reset time gives no state
 * to keep: the next turn tries (HA-20).
 */
export function usageState(input: UsageStateInput): UsageState {
  const { limits, modelFamily, lastLimitStop, lastTurnCompletedAt, now } = input;
  const after = (time: number) => lastTurnCompletedAt === null || lastTurnCompletedAt <= time;
  const windows =
    limits._tag === "Known" && after(limits.checkedAt)
      ? limits.windows.filter((window) => appliesTo(window.family, modelFamily))
      : [];
  const full = windows.filter(isFull);
  const readShowsUsage = (stop: LimitStop) =>
    limits._tag === "Known" && limits.checkedAt > stop.at && full.length === 0;
  const heldStops = (lastLimitStop === null ? [] : [lastLimitStop]).filter(
    (stop) => appliesTo(stop.family, modelFamily) && after(stop.at) && !readShowsUsage(stop),
  );
  const resets = [...full, ...heldStops].map((limit) => limit.resetsAt);
  const future = resets.flatMap((reset) => (reset !== null && reset > now ? [reset] : []));
  if (future.length > 0) return { _tag: "NoUsageLeft", until: latest(future) };
  const endNotKnown = resets.some((reset) => reset === null);
  if (endNotKnown || limits._tag === "NotKnown") return { _tag: "NotKnown" };
  return { _tag: "HasUsage" };
}
