// PROTOTYPE — throwaway (#1739).

export const weekdays = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;
export type Weekday = (typeof weekdays)[number];
export type SnoozeDay = "today" | "tomorrow" | Weekday;

export type SnoozeOption =
  | { readonly kind: "after"; readonly minutes: number }
  | { readonly kind: "at"; readonly day: SnoozeDay; readonly time: string };

export interface SnoozeRow {
  readonly key: number;
  readonly option: SnoozeOption;
}

export const maxSnoozeOptions = 8;
export const maxSnoozeMinutes = 30 * 24 * 60;

export const unitMinutes = { minutes: 1, hours: 60, days: 24 * 60 } as const;
export type DurationUnit = keyof typeof unitMinutes;
export const durationUnits: ReadonlyArray<DurationUnit> = ["minutes", "hours", "days"];

const unitNames: Readonly<Record<DurationUnit, readonly [string, string]>> = {
  minutes: ["minute", "minutes"],
  hours: ["hour", "hours"],
  days: ["day", "days"],
};

export const unitLabel = (unit: DurationUnit, count: number) => unitNames[unit][count === 1 ? 0 : 1];

export const isDurationUnit = (value: unknown): value is DurationUnit =>
  durationUnits.some((unit) => unit === value);

export const whenValues: ReadonlyArray<"after" | SnoozeDay> = [
  "after",
  "today",
  "tomorrow",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const fixedWhenLabels: Readonly<Record<string, string>> = {
  after: "In",
  today: "Today",
  tomorrow: "Tomorrow",
};

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const whenLabel = (value: string) => fixedWhenLabels[value] ?? capitalized(value);

export const isSnoozeDay = (value: unknown): value is SnoozeDay =>
  whenValues.some((candidate) => candidate !== "after" && candidate === value);

export const defaultSnoozeOptions: ReadonlyArray<SnoozeOption> = [
  { kind: "after", minutes: 60 },
  { kind: "after", minutes: 180 },
  { kind: "at", day: "today", time: "18:00" },
  { kind: "at", day: "tomorrow", time: "09:00" },
  { kind: "at", day: "monday", time: "09:00" },
];

const addCandidates: ReadonlyArray<SnoozeOption> = [
  ...defaultSnoozeOptions,
  { kind: "after", minutes: 30 },
  { kind: "at", day: "saturday", time: "09:00" },
  { kind: "after", minutes: 24 * 60 },
];

export const snoozeOptionId = (option: SnoozeOption) =>
  option.kind === "after" ? `after:${option.minutes}` : `at:${option.day}:${option.time}`;

export function nextCandidate(options: ReadonlyArray<SnoozeOption>): SnoozeOption {
  const used = new Set(options.map(snoozeOptionId));
  return (
    addCandidates.find((candidate) => !used.has(snoozeOptionId(candidate))) ?? { kind: "after", minutes: 60 }
  );
}

export function sameSnoozeOptions(left: ReadonlyArray<SnoozeOption>, right: ReadonlyArray<SnoozeOption>) {
  const ids = (options: ReadonlyArray<SnoozeOption>) => options.map(snoozeOptionId).toSorted().join("|");
  return ids(left) === ids(right);
}

export function splitMinutes(minutes: number): { readonly amount: number; readonly unit: DurationUnit } {
  const unit =
    durationUnits.toReversed().find((candidate) => minutes % unitMinutes[candidate] === 0) ?? "minutes";
  return { amount: minutes / unitMinutes[unit], unit };
}

function durationLabel(minutes: number) {
  const { amount, unit } = splitMinutes(minutes);
  return `In ${amount} ${unitLabel(unit, amount)}`;
}

const daysAheadByDay: Readonly<Record<string, number>> = { today: 0, tomorrow: 1 };

const daysAheadOf = (day: SnoozeDay, now: Date) =>
  daysAheadByDay[day] ?? ((weekdays.findIndex((weekday) => weekday === day) - now.getDay() + 7) % 7 || 7);

const partsOfDay: ReadonlyArray<{ readonly before: number; readonly label: string }> = [
  { before: 12, label: "This morning" },
  { before: 17, label: "This afternoon" },
  { before: 24, label: "This evening" },
];

const dayLabels: ReadonlyArray<{
  readonly applies: (day: SnoozeDay, daysAhead: number) => boolean;
  readonly label: (day: SnoozeDay, hour: number) => string;
}> = [
  {
    applies: (_day, daysAhead) => daysAhead === 0,
    label: (_day, hour) => partsOfDay.find((part) => hour < part.before)?.label ?? "",
  },
  { applies: (_day, daysAhead) => daysAhead === 1, label: () => "Tomorrow" },
  { applies: (day) => day === "monday", label: () => "Next week" },
  { applies: (_day, daysAhead) => daysAhead === 7, label: (day) => `Next ${capitalized(day)}` },
  { applies: () => true, label: (day) => capitalized(day) },
];

const timeLabel = (date: Date) => date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });

export interface ResolvedSnooze {
  readonly id: string;
  readonly label: string;
  readonly when: string;
  readonly wakeMinute: number;
}

function wakeOf(option: SnoozeOption, now: Date) {
  if (option.kind === "after")
    return { wake: new Date(now.getTime() + option.minutes * 60_000), daysAhead: 0 };
  const daysAhead = daysAheadOf(option.day, now);
  const wake = new Date(now);
  wake.setDate(wake.getDate() + daysAhead);
  wake.setHours(Number(option.time.slice(0, 2)), Number(option.time.slice(3)), 0, 0);
  return { wake, daysAhead };
}

export function resolveSnooze(option: SnoozeOption, now: Date): ResolvedSnooze | null {
  const { wake, daysAhead } = wakeOf(option, now);
  if (wake.getTime() <= now.getTime()) return null;
  const label =
    option.kind === "after"
      ? durationLabel(option.minutes)
      : (dayLabels
          .find((candidate) => candidate.applies(option.day, daysAhead))
          ?.label(option.day, Number(option.time.slice(0, 2))) ?? "");
  const labelNamesDay = option.kind === "at" && !(daysAhead > 1 && option.day === "monday");
  const time = timeLabel(wake);
  const sameDay = wake.toDateString() === now.toDateString();
  return {
    id: snoozeOptionId(option),
    label,
    when:
      labelNamesDay || sameDay ? time : `${wake.toLocaleDateString(undefined, { weekday: "short" })} ${time}`,
    wakeMinute: Math.floor(wake.getTime() / 60_000),
  };
}

export function sortSnoozeRows(rows: ReadonlyArray<SnoozeRow>, now: Date): ReadonlyArray<SnoozeRow> {
  const wakeOrder = (row: SnoozeRow) =>
    resolveSnooze(row.option, now)?.wakeMinute ?? Number.POSITIVE_INFINITY;
  return rows.toSorted((left, right) => {
    const leftWake = wakeOrder(left);
    const rightWake = wakeOrder(right);
    return leftWake === rightWake ? 0 : leftWake - rightWake;
  });
}

export type SnoozePreview =
  | { readonly tone: "muted"; readonly text: string }
  | { readonly tone: "menu"; readonly label: string; readonly when: string };

export function snoozePreviews(
  options: ReadonlyArray<SnoozeOption>,
  now: Date,
): ReadonlyArray<SnoozePreview> {
  const resolved = options.map((option) => resolveSnooze(option, now));
  return resolved.map((current, index): SnoozePreview => {
    if (current === null) return { tone: "muted", text: "Passed for today" };
    const earlier = resolved.slice(0, index).flatMap((candidate) => (candidate ? [candidate] : []));
    if (earlier.some((candidate) => candidate.id === current.id))
      return { tone: "muted", text: "Duplicate of an option above" };
    if (earlier.some((candidate) => candidate.wakeMinute === current.wakeMinute))
      return { tone: "muted", text: "Same time as an option above" };
    return { tone: "menu", label: current.label, when: current.when };
  });
}

export function snoozeMenuOrder(options: ReadonlyArray<SnoozeOption>, now: Date): ReadonlyArray<string> {
  const menu = options
    .flatMap((option) => resolveSnooze(option, now) ?? [])
    .toSorted((left, right) => left.wakeMinute - right.wakeMinute)
    .filter(
      (preset, index, sorted) =>
        sorted.findIndex((candidate) => candidate.wakeMinute === preset.wakeMinute) === index,
    );
  const labels = [...menu.map((preset) => preset.label), "Indefinitely"];
  const repeated = new Set(labels.filter((label, index) => labels.indexOf(label) !== index));
  return [
    ...menu.map((preset) => (repeated.has(preset.label) ? `${preset.label} ${preset.when}` : preset.label)),
    "Indefinitely",
  ];
}
