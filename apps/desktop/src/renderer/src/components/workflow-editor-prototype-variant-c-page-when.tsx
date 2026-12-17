// PROTOTYPE — throwaway. The part "When" of the reading view of variant C of the Workflow editor:
// each Trigger as one sentence, with the values that a person corrects by hand (wayfinder ticket
// #1536). Delete this file with the other workflow-editor-prototype files.

import { cn } from "@cogwork/ui/lib/utils";
import {
  RiGitPullRequestLine,
  RiMicLine,
  RiNodeTree,
  RiQuestionLine,
  RiRecordCircleLine,
  RiTimeLine,
} from "@remixicon/react";
import type { ReactNode } from "react";

import type { TriggerGroup, TriggerParameter } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import type { TriggerView } from "./workflow-editor-prototype-document-read";
import { type PlacedTrigger, triggerRows } from "./workflow-editor-prototype-variant-c-changes";
import { useVariantC, useWorkflowView } from "./workflow-editor-prototype-variant-c-context";
import type { DiffRow } from "./workflow-editor-prototype-variant-c-diff";
import {
  addedBlock,
  Changed,
  DiagnosticMark,
  diagnosticsAt,
  PartHeading,
  removedBlock,
} from "./workflow-editor-prototype-variant-c-marks";
import { ChainSentence } from "./workflow-editor-prototype-variant-c-page-when-chain";
import { TriggerRowContext, useTriggerRow } from "./workflow-editor-prototype-variant-c-page-when-context";
import {
  conditionsPhrase,
  isChain,
  plainSentence,
  type SentencePart,
  sentenceParts,
  textParameter,
  weekdaysOf,
} from "./workflow-editor-prototype-variant-c-sentence";
import { ChecksValue, ChoiceValue, TextValue } from "./workflow-editor-prototype-variant-c-values";
import { durationWords } from "./workflow-editor-prototype-variant-c-words";

const groupIcons: Readonly<Record<TriggerGroup, typeof RiTimeLine>> = {
  Schedule: RiTimeLine,
  Issue: RiRecordCircleLine,
  "Pull request": RiGitPullRequestLine,
  Granola: RiMicLine,
  Cogwork: RiNodeTree,
};

function TriggerIcon({ trigger }: { trigger: TriggerView }) {
  const Icon = trigger.entry === null ? RiQuestionLine : groupIcons[trigger.entry.group];
  return <Icon aria-hidden className="size-4" />;
}

const weekdayChecks = [
  { day: 1, label: "Monday" },
  { day: 2, label: "Tuesday" },
  { day: 3, label: "Wednesday" },
  { day: 4, label: "Thursday" },
  { day: 5, label: "Friday" },
  { day: 6, label: "Saturday" },
  { day: 0, label: "Sunday" },
];

const intervals = ["15m", "30m", "1h", "2h", "6h", "12h", "1d"];

interface ValueProps {
  readonly path: FrontMatterPath;
  readonly trigger: TriggerView;
  readonly part: Extract<SentencePart, { kind: "value" }>;
}

function WeekdaysValue({ path, trigger, part }: ValueProps) {
  const { actions } = useWorkflowEditor();
  const days = weekdaysOf(trigger);
  const toggle = (key: string) => {
    const day = Number(key);
    const next = days.includes(day) ? days.filter((candidate) => candidate !== day) : [...days, day];
    if (next.length === 0 || next.length === weekdayChecks.length) {
      actions.removeField(path);
      return;
    }
    actions.setField(
      path,
      next.toSorted((left, right) => left - right),
    );
  };
  return (
    <ChecksValue
      label="Days"
      text={part.text}
      checks={weekdayChecks.map((check) => ({
        key: `${check.day}`,
        label: check.label,
        checked: days.includes(check.day),
      }))}
      onToggle={toggle}
    />
  );
}

function IntervalValue({ path, trigger, part }: ValueProps) {
  const { actions } = useWorkflowEditor();
  const value = textParameter(trigger, part.parameter.name);
  const listed = intervals.includes(value) || value === "" ? intervals : [value, ...intervals];
  return (
    <ChoiceValue
      label={part.parameter.label}
      text={part.text}
      value={value}
      choices={listed.map((interval) => ({ value: interval, label: durationWords(interval) }))}
      onChoose={(interval) => actions.setField(path, interval)}
    />
  );
}

function ParameterValue(props: ValueProps) {
  const { actions } = useWorkflowEditor();
  const { path, part } = props;
  if (part.parameter.kind === "weekdays") return <WeekdaysValue {...props} />;
  if (part.parameter.kind === "duration") return <IntervalValue {...props} />;
  return (
    <TextValue
      label={part.parameter.label}
      text={part.text}
      value={part.text}
      type={part.parameter.kind === "time-of-day" ? "time" : "text"}
      onWrite={(value) => actions.setField(path, value)}
    />
  );
}

const earlierTextOf = (earlier: TriggerView | null, parameter: TriggerParameter, text: string) => {
  if (earlier === null) return null;
  const before = sentenceParts(earlier).find(
    (part) => part.kind === "value" && part.parameter.name === parameter.name,
  );
  return before === undefined || before.text === text ? null : before.text;
};

/** The sentence of a Trigger that is not a chain, and the filters after it. */
function EventSentence() {
  const { placed, earlier } = useTriggerRow();
  const { trigger, index } = placed;
  const conditions = conditionsPhrase(trigger);
  const earlierConditions = earlier === null ? conditions : conditionsPhrase(earlier);
  return (
    <>
      {sentenceParts(trigger).map((part) =>
        part.kind === "text" ? (
          part.text
        ) : (
          <Changed key={part.parameter.name} earlier={earlierTextOf(earlier, part.parameter, part.text)}>
            <ParameterValue path={["triggers", index, part.parameter.name]} trigger={trigger} part={part} />
          </Changed>
        ),
      )}
      <Changed earlier={earlierConditions === conditions ? null : earlierConditions}>
        {conditions === "" ? undefined : conditions}
      </Changed>
      .
    </>
  );
}

const triggerLine = "flex gap-2.5";

/** The column of the icon of a row. Its height is the height of the first line of the sentence. */
function IconColumn({ children }: { children: ReactNode }) {
  return (
    <span className="flex h-[1.625em] w-4 shrink-0 items-center justify-center text-muted-foreground">
      {children}
    </span>
  );
}

/** A Trigger of the document: its icon, or the mark of the Diagnostics that name it, and its sentence. */
function LiveTrigger() {
  const { meta } = useWorkflowEditor();
  const { placed } = useTriggerRow();
  const diagnostics = diagnosticsAt(meta.diagnostics, ["triggers", placed.index]);
  return (
    <>
      <IconColumn>
        {diagnostics.length > 0 ? (
          <DiagnosticMark diagnostics={diagnostics} />
        ) : (
          <TriggerIcon trigger={placed.trigger} />
        )}
      </IconColumn>
      <p className="min-w-0 flex-1">{isChain(placed.trigger) ? <ChainSentence /> : <EventSentence />}</p>
    </>
  );
}

function TriggerRow({ row }: { row: DiffRow<PlacedTrigger> }) {
  if (row.kind === "removed") {
    return (
      <li className={cn(triggerLine, removedBlock)}>
        <IconColumn>
          <TriggerIcon trigger={row.before.trigger} />
        </IconColumn>
        <p className="min-w-0 flex-1">{plainSentence(row.before.trigger)}</p>
      </li>
    );
  }
  const earlier = row.kind === "changed" ? row.before.trigger : null;
  return (
    <TriggerRowContext value={{ state: { placed: row.after, earlier } }}>
      <li className={cn(triggerLine, row.kind === "added" && addedBlock)}>
        <LiveTrigger />
      </li>
    </TriggerRowContext>
  );
}

const rowKey = (row: DiffRow<PlacedTrigger>) =>
  row.kind === "removed" ? `before:${row.before.index}` : `after:${row.after.index}`;

/** "When": each Trigger of the Workflow. Any one starts it (WM-30). */
export function WhenPart() {
  const { meta } = useVariantC();
  const view = useWorkflowView();
  return (
    <section className="flex flex-col gap-2">
      <PartHeading>When</PartHeading>
      <ul className="flex flex-col gap-1.5">
        {triggerRows(meta.previous, view).map((row) => (
          <TriggerRow key={rowKey(row)} row={row} />
        ))}
      </ul>
    </section>
  );
}
