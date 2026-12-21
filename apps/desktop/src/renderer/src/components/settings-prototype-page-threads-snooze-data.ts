// PROTOTYPE — throwaway (#1739).
import * as DateTime from "effect/DateTime";
import * as Option from "effect/Option";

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
export type SnoozeWhen = "after" | SnoozeDay;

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

export const whenValues: ReadonlyArray<SnoozeWhen> = [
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

const fixedWhenLabels: Readonly<Partial<Record<SnoozeWhen, string>>> = {
  after: "In",
  today: "Today",
  tomorrow: "Tomorrow",
};

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export const whenLabel = (value: SnoozeWhen) => fixedWhenLabels[value] ?? capitalized(value);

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

export function splitMinutes(minutes: number) {
  const unit =
    durationUnits.toReversed().find((candidate) => minutes % unitMinutes[candidate] === 0) ?? "minutes";
  return { amount: minutes / unitMinutes[unit], unit };
}

function durationLabel(minutes: number) {
  const { amount, unit } = splitMinutes(minutes);
  return `In ${amount} ${unitLabel(unit, amount)}`;
}

const daysAheadByDay: Readonly<Partial<Record<SnoozeDay, number>>> = { today: 0, tomorrow: 1 };

const daysAheadOf = (day: SnoozeDay, now: DateTime.Zoned) =>
  daysAheadByDay[day] ??
  ((weekdays.findIndex((weekday) => weekday === day) - DateTime.getPart(now, "weekDay") + 7) % 7 || 7);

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

const timeLabel = (at: DateTime.Zoned) => DateTime.formatLocal(at, { hour: "2-digit", minute: "2-digit" });

export interface ResolvedSnooze {
  readonly id: string;
  readonly label: string;
  readonly when: string;
  readonly wakeMinute: number;
}

function wakeOf(option: SnoozeOption, now: DateTime.Zoned) {
  if (option.kind === "after") return { wake: DateTime.add(now, { minutes: option.minutes }), daysAhead: 0 };
  const daysAhead = daysAheadOf(option.day, now);
  const wake = DateTime.mutate(now, (wallClock) => {
    wallClock.setUTCDate(wallClock.getUTCDate() + daysAhead);
    wallClock.setUTCHours(Number(option.time.slice(0, 2)), Number(option.time.slice(3)), 0, 0);
  });
  return { wake, daysAhead };
}

export function resolveSnooze(option: SnoozeOption, now: DateTime.Zoned): Option.Option<ResolvedSnooze> {
  const { wake, daysAhead } = wakeOf(option, now);
  if (DateTime.isLessThanOrEqualTo(wake, now)) return Option.none();
  const label =
    option.kind === "after"
      ? durationLabel(option.minutes)
      : (dayLabels
          .find((candidate) => candidate.applies(option.day, daysAhead))
          ?.label(option.day, Number(option.time.slice(0, 2))) ?? "");
  const labelNamesDay = option.kind === "at" && !(daysAhead > 1 && option.day === "monday");
  const time = timeLabel(wake);
  const sameDay = DateTime.formatIsoDate(wake) === DateTime.formatIsoDate(now);
  return Option.some({
    id: snoozeOptionId(option),
    label,
    when: labelNamesDay || sameDay ? time : `${DateTime.formatLocal(wake, { weekday: "short" })} ${time}`,
    wakeMinute: Math.floor(DateTime.toEpochMillis(wake) / 60_000),
  });
}

const compareWakeOrder = (leftWake: number, rightWake: number) =>
  leftWake === rightWake ? 0 : leftWake - rightWake;

export function sortSnoozeRows(
  rows: ReadonlyArray<SnoozeRow>,
  now: DateTime.Zoned,
): ReadonlyArray<SnoozeRow> {
  const wakeOrder = (row: SnoozeRow) =>
    Option.match(resolveSnooze(row.option, now), {
      onNone: () => Number.POSITIVE_INFINITY,
      onSome: (resolved) => resolved.wakeMinute,
    });
  return rows.toSorted((left, right) => compareWakeOrder(wakeOrder(left), wakeOrder(right)));
}

export type SnoozePreview =
  | { readonly tone: "muted"; readonly text: string }
  | { readonly tone: "menu"; readonly label: string; readonly when: string };

function previewAmong(
  current: Option.Option<ResolvedSnooze>,
  index: number,
  resolved: ReadonlyArray<Option.Option<ResolvedSnooze>>,
): SnoozePreview {
  if (Option.isNone(current)) return { tone: "muted", text: "Passed for today" };
  const earlier = resolved.slice(0, index).flatMap(Option.toArray);
  if (earlier.some((candidate) => candidate.id === current.value.id))
    return { tone: "muted", text: "Duplicate of an option above" };
  if (earlier.some((candidate) => candidate.wakeMinute === current.value.wakeMinute))
    return { tone: "muted", text: "Same time as an option above" };
  return { tone: "menu", label: current.value.label, when: current.value.when };
}

export function snoozePreviews(
  options: ReadonlyArray<SnoozeOption>,
  now: DateTime.Zoned,
): ReadonlyArray<SnoozePreview> {
  return options.map((option) => resolveSnooze(option, now)).map(previewAmong);
}

export function snoozeMenuOrder(
  options: ReadonlyArray<SnoozeOption>,
  now: DateTime.Zoned,
): ReadonlyArray<string> {
  const menu = options
    .flatMap((option) => Option.toArray(resolveSnooze(option, now)))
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
