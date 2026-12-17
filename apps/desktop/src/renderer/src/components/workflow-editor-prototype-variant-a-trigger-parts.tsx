// PROTOTYPE — throwaway. The parts of the sentence of a Trigger in variant A of the Workflow
// editor (wayfinder ticket #1536): each part is a word of the sentence that opens the control of
// one parameter. Delete this file with the other workflow-editor-prototype files.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { cn } from "@cogwork/ui/lib/utils";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { DiagnosticMark, markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { closePopoverOnEnter, DurationField } from "./workflow-editor-prototype-variant-a-duration";
import { useTriggerRow } from "./workflow-editor-prototype-variant-a-trigger-context";
import {
  parameterText,
  type PartPiece,
  type TriggerPartName,
  weekdayNames,
  weekdaysOf,
} from "./workflow-editor-prototype-variant-a-trigger-sentence";
import { useMarkTarget } from "./workflow-editor-prototype-variant-a-ui";

interface PartLook {
  readonly quiet: boolean;
  readonly missing: boolean;
}

/** A word of a sentence that a person clicks: the dotted line says that it opens a control. */
export const partClassName = ({ quiet, missing }: PartLook) =>
  cn(
    "cursor-pointer rounded-sm font-medium text-foreground underline decoration-foreground/30 decoration-dotted underline-offset-4 outline-none hover:decoration-foreground hover:decoration-solid focus-visible:ring-2 focus-visible:ring-ring data-popup-open:decoration-foreground data-popup-open:decoration-solid",
    quiet && "font-normal text-muted-foreground decoration-muted-foreground/40 hover:text-foreground",
    missing && "text-destructive decoration-destructive/50 hover:decoration-destructive",
  );

interface PartProps {
  readonly piece: PartPiece;
}

function PartPopover({ piece, title, children }: PartProps & { title: string; children: ReactNode }) {
  return (
    <Popover>
      <PopoverTrigger className={partClassName(piece)}>{piece.text}</PopoverTrigger>
      <PopoverContent align="start" className="w-64">
        <span className="text-xs font-medium text-muted-foreground">{title}</span>
        {children}
      </PopoverContent>
    </Popover>
  );
}

function LabelPart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  return (
    <PartPopover piece={piece} title="Label">
      <Input
        aria-label="Label"
        placeholder="ready-for-agent"
        value={parameterText(state.trigger, "label")}
        onChange={(event) => actions.set("label", event.currentTarget.value)}
        onKeyDown={closePopoverOnEnter}
      />
    </PartPopover>
  );
}

/** The label of "a new comment from a person": with no label, each comment starts a Run. */
function OptionalLabelPart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  function change(label: string) {
    if (label === "") return actions.remove("label");
    actions.set("label", label);
  }
  return (
    <PartPopover piece={piece} title="Only with the label">
      <Input
        aria-label="Only with the label"
        placeholder="Any label"
        value={parameterText(state.trigger, "label")}
        onChange={(event) => change(event.currentTarget.value)}
        onKeyDown={closePopoverOnEnter}
      />
    </PartPopover>
  );
}

function BotPart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  return (
    <PartPopover piece={piece} title="Bot">
      <Input
        aria-label="Bot"
        placeholder="cursor[bot]"
        value={parameterText(state.trigger, "bot")}
        onChange={(event) => actions.set("bot", event.currentTarget.value)}
        onKeyDown={closePopoverOnEnter}
      />
    </PartPopover>
  );
}

function IntervalPart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  return (
    <PartPopover piece={piece} title="Each">
      <DurationField
        label="Interval"
        value={parameterText(state.trigger, "interval")}
        onChange={(interval) => actions.set("interval", interval)}
      />
    </PartPopover>
  );
}

function TimePart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  return (
    <PartPopover piece={piece} title="Time of day">
      <Input
        type="time"
        aria-label="Time of day"
        value={parameterText(state.trigger, "at")}
        onChange={(event) => actions.set("at", event.currentTarget.value)}
        onKeyDown={closePopoverOnEnter}
      />
    </PartPopover>
  );
}

function DateTimePart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  return (
    <PartPopover piece={piece} title="Date and time">
      <Input
        type="datetime-local"
        aria-label="Date and time"
        value={parameterText(state.trigger, "at")}
        onChange={(event) => actions.set("at", event.currentTarget.value)}
        onKeyDown={closePopoverOnEnter}
      />
    </PartPopover>
  );
}

/** Monday first. The document has 0 for Sunday. */
const weekOrder = [1, 2, 3, 4, 5, 6, 0];

/** No list of days in the document is each day, so each day shows as pressed. */
function WeekdaysPart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  const days = weekdaysOf(state.trigger);
  const pressed = days.length === 0 ? weekOrder : days;
  function change(values: ReadonlyArray<string>) {
    const next = weekOrder
      .filter((day) => values.includes(String(day)))
      .toSorted((left, right) => left - right);
    if (next.length === 0 || next.length === weekOrder.length) return actions.remove("weekdays");
    actions.set("weekdays", next);
  }
  return (
    <PartPopover piece={piece} title="On">
      <ToggleGroup
        multiple
        variant="outline"
        size="sm"
        spacing={1}
        aria-label="Days of the week"
        className="w-full"
        value={pressed.map(String)}
        onValueChange={change}
      >
        {weekOrder.map((day) => (
          <ToggleGroupItem
            key={day}
            value={String(day)}
            aria-label={weekdayNames[day]}
            className="flex-1 px-0 text-xs font-normal text-muted-foreground aria-pressed:border-foreground/25 aria-pressed:font-medium aria-pressed:text-foreground"
          >
            {weekdayNames[day]?.slice(0, 2)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </PartPopover>
  );
}

/** The Workflow of a chain Trigger: each Workflow that starts a Run, but not this one. */
function WorkflowPart({ piece }: PartProps) {
  const { state, actions, meta } = useTriggerRow();
  const { meta: editor } = useWorkflowEditor();
  const path = [...meta.path, "workflow"];
  const mark = useMarkTarget(path);
  const names = editor.workflows.flatMap((workflow) =>
    workflow.form === "run" && workflow.name !== editor.view?.name ? [workflow.name] : [],
  );
  return (
    <span {...mark} className={cn("rounded-sm", markedClassName)}>
      <DropdownMenu>
        <DropdownMenuTrigger className={partClassName(piece)}>{piece.text}</DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-52">
          <DropdownMenuRadioGroup
            value={state.trigger.workflow ?? ""}
            onValueChange={(name: string) => actions.set("workflow", name)}
          >
            {names.map((name) => (
              <DropdownMenuRadioItem key={name} value={name} closeOnClick>
                {name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>{" "}
      <DiagnosticMark path={path} />
    </span>
  );
}

/** WM-33: a chain Trigger fires on a result with a value, or on a failed result when it says so. */
function RunEndPart({ piece }: PartProps) {
  const { state, actions } = useTriggerRow();
  function change(end: string) {
    if (end === "failure") return actions.set("result", "failure");
    actions.remove("result");
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={partClassName(piece)}>{piece.text}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-52">
        <DropdownMenuRadioGroup value={state.trigger.result ?? "value"} onValueChange={change}>
          <DropdownMenuRadioItem value="value" closeOnClick>
            Ended with a value
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="failure" closeOnClick>
            Failed
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const partEditors: Readonly<Record<TriggerPartName, (props: PartProps) => ReactNode>> = {
  interval: IntervalPart,
  weekdays: WeekdaysPart,
  time: TimePart,
  "date-time": DateTimePart,
  label: LabelPart,
  "optional-label": OptionalLabelPart,
  bot: BotPart,
  workflow: WorkflowPart,
  "run-end": RunEndPart,
};

/** One part of the sentence of a Trigger, with the control of its parameter. */
export function TriggerPart({ piece }: PartProps) {
  const Editor = partEditors[piece.part];
  return <Editor piece={piece} />;
}
