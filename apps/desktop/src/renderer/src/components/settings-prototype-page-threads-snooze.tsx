// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { useAtom, useAtomInitialValues, useAtomValue } from "@effect/atom-react";
import { RiAddLine, RiCloseLine, RiSubtractLine } from "@remixicon/react";
import * as DateTime from "effect/DateTime";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { SettingResetButton, SettingsRow } from "./settings-prototype-layout";
import { snoozeOptionsTargetId } from "./settings-prototype-page-threads-data";
import {
  defaultSnoozeOptions,
  type DurationUnit,
  durationUnits,
  isDurationUnit,
  maxSnoozeMinutes,
  maxSnoozeOptions,
  nextCandidate,
  sameSnoozeOptions,
  snoozeMenuOrder,
  type SnoozeOption,
  type SnoozePreview,
  snoozePreviews,
  type SnoozeRow,
  type SnoozeWhen,
  sortSnoozeRows,
  splitMinutes,
  unitLabel,
  unitMinutes,
  whenLabel,
  whenValues,
} from "./settings-prototype-page-threads-snooze-data";
import { settingsWords } from "./settings-prototype-words";

interface KindMemory {
  readonly minutes: number;
  readonly time: string;
}

function withWhen(option: SnoozeOption, when: SnoozeWhen, memory: KindMemory): SnoozeOption {
  if (when === "after") return option.kind === "after" ? option : { kind: "after", minutes: memory.minutes };
  return { kind: "at", day: when, time: option.kind === "at" ? option.time : memory.time };
}

const rememberOption = (memory: KindMemory, option: SnoozeOption): KindMemory =>
  option.kind === "after" ? { ...memory, minutes: option.minutes } : { ...memory, time: option.time };

const chosenUnitAtom = Atom.family((_instance: string) => Atom.make<DurationUnit>("minutes"));

function DurationFields({ minutes, onChange }: { minutes: number; onChange: (minutes: number) => void }) {
  const instance = useId();
  useAtomInitialValues([[chosenUnitAtom(instance), splitMinutes(minutes).unit]]);
  const [chosenUnit, setChosenUnit] = useAtom(chosenUnitAtom(instance));
  const unit = minutes % unitMinutes[chosenUnit] === 0 ? chosenUnit : splitMinutes(minutes).unit;
  const amount = minutes / unitMinutes[unit];
  const maxAmount = Math.floor(maxSnoozeMinutes / unitMinutes[unit]);
  const commit = (value: number) => {
    if (!Number.isFinite(value)) return;
    const next = Math.min(maxAmount, Math.max(1, Math.round(value)));
    if (next !== amount) onChange(next * unitMinutes[unit]);
  };
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <div className="flex w-32 items-center gap-0.5">
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Decrease"
          disabled={amount <= 1}
          onClick={() => commit(amount - 1)}
        >
          <RiSubtractLine />
        </Button>
        <Input
          key={`${minutes}:${unit}`}
          type="number"
          aria-label="Amount"
          min={1}
          max={maxAmount}
          step={1}
          defaultValue={amount}
          className="h-7 min-w-0 flex-1 px-1 text-center"
          onBlur={(event) => commit(Number(event.target.value))}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(Number(event.currentTarget.value));
          }}
        />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Increase"
          disabled={amount >= maxAmount}
          onClick={() => commit(amount + 1)}
        >
          <RiAddLine />
        </Button>
      </div>
      <Select
        value={unit}
        onValueChange={(value) => {
          if (!isDurationUnit(value)) return;
          setChosenUnit(value);
          onChange(Math.min(amount * unitMinutes[value], maxSnoozeMinutes));
        }}
      >
        <SelectTrigger size="sm" className="w-28" aria-label="Unit">
          <SelectValue>{unitLabel(unit, amount)}</SelectValue>
        </SelectTrigger>
        <SelectContent className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            {durationUnits.map((value) => (
              <SelectItem key={value} value={value}>
                {unitLabel(value, amount)}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}

function TimeField({ time, onChange }: { time: string; onChange: (time: string) => void }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">at</span>
      <Input
        type="time"
        className="h-7 w-32"
        aria-label="Time"
        value={time}
        onChange={(event) => {
          if (/^\d{2}:\d{2}$/.test(event.target.value)) onChange(event.target.value);
        }}
      />
    </div>
  );
}

const kindMemoryAtom = Atom.family((_instance: string) =>
  Atom.make<KindMemory>({ minutes: 60, time: "09:00" }),
);

function SnoozeOptionFields({
  option,
  onChange,
}: {
  option: SnoozeOption;
  onChange: (option: SnoozeOption) => void;
}) {
  const when = option.kind === "after" ? "after" : option.day;
  const [memory, setMemory] = useAtom(kindMemoryAtom(useId()));
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Select<SnoozeWhen>
        value={when}
        onValueChange={(value) => {
          if (value === null) return;
          const next = withWhen(option, value, memory);
          if (next.kind !== option.kind) setMemory(rememberOption(memory, option));
          onChange(next);
        }}
      >
        <SelectTrigger size="sm" className="w-32" aria-label="When">
          <SelectValue>{whenLabel(when)}</SelectValue>
        </SelectTrigger>
        <SelectContent className="w-auto min-w-(--anchor-width)">
          <SelectGroup>
            {whenValues.map((value) => (
              <SelectItem key={value} value={value}>
                {whenLabel(value)}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
      {option.kind === "after" ? (
        <DurationFields minutes={option.minutes} onChange={(minutes) => onChange({ ...option, minutes })} />
      ) : (
        <TimeField time={option.time} onChange={(time) => onChange({ ...option, time })} />
      )}
    </div>
  );
}

function PreviewText({ preview }: { preview: SnoozePreview }) {
  if (preview.tone === "muted") return <span className="truncate">{preview.text}</span>;
  return (
    <span className="truncate">
      <span className="text-foreground">{preview.label}</span>
      <span className="ps-2 tabular-nums">{preview.when}</span>
    </span>
  );
}

function SnoozeOptionList({
  rows,
  now,
  onChange,
  onSettle,
}: {
  rows: ReadonlyArray<SnoozeRow>;
  now: DateTime.Zoned;
  onChange: (rows: ReadonlyArray<SnoozeRow>) => void;
  onSettle: () => void;
}) {
  const options = rows.map((row) => row.option);
  const previews = snoozePreviews(options, now);
  const atLimit = rows.length >= maxSnoozeOptions;
  const nextKey = Math.max(-1, ...rows.map((row) => row.key)) + 1;
  return (
    <div
      className="flex flex-col gap-1.5 pt-3 pb-2"
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (event.currentTarget.contains(next)) return;
        if (next instanceof Element && next.closest('[data-slot="select-content"]')) return;
        onSettle();
      }}
    >
      {rows.map((row, index) => (
        <fieldset
          key={row.key}
          aria-label={`Snooze option ${index + 1}`}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          <SnoozeOptionFields
            option={row.option}
            onChange={(option) =>
              onChange(
                rows.map((candidate) => (candidate.key === row.key ? { ...candidate, option } : candidate)),
              )
            }
          />
          <div className="ml-auto flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <PreviewText preview={previews[index]} />
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={`Remove snooze option ${index + 1}`}
              onClick={() => onChange(rows.filter((candidate) => candidate.key !== row.key))}
            >
              <RiCloseLine />
            </Button>
          </div>
        </fieldset>
      ))}
      <p className="text-xs text-muted-foreground">
        {rows.length === 0
          ? "Menus offer only Custom…"
          : `Menu now: ${snoozeMenuOrder(options, now).join(" · ")}`}
      </p>
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="text-muted-foreground"
          aria-disabled={atLimit || undefined}
          onClick={
            atLimit ? undefined : () => onChange([...rows, { key: nextKey, option: nextCandidate(options) }])
          }
        >
          <RiAddLine />
          Add option
        </Button>
        {atLimit ? (
          <span className="ps-2 text-xs text-muted-foreground">Up to {maxSnoozeOptions} options</span>
        ) : null}
      </div>
    </div>
  );
}

const defaultRows = (now: DateTime.Zoned) =>
  sortSnoozeRows(
    defaultSnoozeOptions.map((option, key) => ({ key, option })),
    now,
  );

const mountTimeAtom = Atom.family((_instance: string) =>
  Atom.readable(() => DateTime.setZone(DateTime.nowUnsafe(), DateTime.zoneMakeLocal())),
);

const snoozeRowsAtom = Atom.family((instance: string) =>
  Atom.writable(
    (get) => defaultRows(get(mountTimeAtom(instance))),
    (ctx, rows: ReadonlyArray<SnoozeRow>) => ctx.setSelf(rows),
  ),
);

export function SnoozeOptionsRow() {
  const instance = useId();
  const now = useAtomValue(mountTimeAtom(instance));
  const [rows, setRows] = useAtom(snoozeRowsAtom(instance));
  const isDefault = sameSnoozeOptions(
    rows.map((row) => row.option),
    defaultSnoozeOptions,
  );
  const list = (
    <SnoozeOptionList
      rows={rows}
      now={now}
      onChange={setRows}
      onSettle={() => setRows((current) => sortSnoozeRows(current, now))}
    />
  );
  return (
    <SettingsRow
      id={snoozeOptionsTargetId}
      title="Snooze options"
      description="Choices in every snooze menu, listed soonest first. Weekdays mean the next one after today."
      reset={
        isDefault ? null : (
          <SettingResetButton
            ariaLabel="Reset snooze options to default"
            tooltip={settingsWords.reset.machine}
            onClick={() => setRows(defaultRows(now))}
          />
        )
      }
    >
      {list}
    </SettingsRow>
  );
}
