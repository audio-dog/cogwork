// PROTOTYPE — throwaway. The match of a chain Trigger in variant A of the Workflow editor
// (wayfinder ticket #1536, WM-34): one chip for each field of the match, and a menu of the fields
// that the result of the named Workflow declares. Delete this file with the other
// workflow-editor-prototype files.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { cn } from "@cogwork/ui/lib/utils";
import { RiAddLine, RiCloseLine } from "@remixicon/react";
import { Fragment } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { MatchField, MatchFieldKind } from "./workflow-editor-prototype-document-check";
import type { MatchValue } from "./workflow-editor-prototype-document-read";
import { DiagnosticMark, markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { useTriggerRow } from "./workflow-editor-prototype-variant-a-trigger-context";
import { matchValueText } from "./workflow-editor-prototype-variant-a-trigger-sentence";
import { useDiagnosticsAt, useMarkTarget } from "./workflow-editor-prototype-variant-a-ui";

const kindWords: Readonly<Record<MatchFieldKind, string>> = {
  text: "Text",
  number: "Number",
  "yes-no": "Yes or no",
  enum: "One of a list",
};

interface MatchProps {
  readonly name: string;
  readonly value: MatchValue;
}

const valueClassName =
  "cursor-pointer rounded-sm underline decoration-current/40 decoration-dotted underline-offset-2 outline-none hover:decoration-current hover:decoration-solid focus-visible:ring-2 focus-visible:ring-ring data-popup-open:decoration-solid";

const valueFieldClassName =
  "field-sizing-content h-5 w-auto max-w-48 min-w-12 rounded-sm bg-background/70 px-1 text-[0.8125rem] font-medium md:text-[0.8125rem]";

/** A field with a closed list of values: the values of an `enum`, or yes and no. */
function MatchValueMenu({ name, value, field }: MatchProps & { field: MatchField }) {
  const { actions } = useTriggerRow();
  function choose(position: string) {
    const next = field.values[Number(position)];
    if (next !== undefined) actions.setIn(["where", name], next);
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={valueClassName}>{matchValueText(value)}</DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-44">
        <DropdownMenuRadioGroup value={String(field.values.indexOf(value))} onValueChange={choose}>
          {field.values.map((candidate, position) => (
            <DropdownMenuRadioItem key={matchValueText(candidate)} value={String(position)} closeOnClick>
              {matchValueText(candidate)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MatchTextField({ name, value }: MatchProps) {
  const { actions } = useTriggerRow();
  return (
    <Input
      variant="ghost"
      aria-label={`The value of ${name}`}
      placeholder="a text"
      className={valueFieldClassName}
      value={matchValueText(value)}
      onChange={(event) => actions.setIn(["where", name], event.currentTarget.value)}
    />
  );
}

/** The field keeps what the person types, and writes it when it is a number. */
function MatchNumberField({ name, value }: MatchProps) {
  const { actions } = useTriggerRow();
  function change(typed: string) {
    const next = Number(typed);
    if (typed.trim() !== "" && Number.isFinite(next)) actions.setIn(["where", name], next);
  }
  return (
    <Input
      variant="ghost"
      inputMode="decimal"
      aria-label={`The value of ${name}`}
      className={cn(valueFieldClassName, "tabular-nums")}
      defaultValue={matchValueText(value)}
      onChange={(event) => change(event.currentTarget.value)}
    />
  );
}

/** A field that the result does not declare has no control: the person removes the match. */
function MatchValueControl({ name, value, field }: MatchProps & { field: MatchField | undefined }) {
  if (field === undefined) return <span>{matchValueText(value)}</span>;
  if (field.values.length > 0) return <MatchValueMenu name={name} value={value} field={field} />;
  if (field.kind === "number") return <MatchNumberField name={name} value={value} />;
  return <MatchTextField name={name} value={value} />;
}

function MatchChip({ name, value, field }: MatchProps & { field: MatchField | undefined }) {
  const { actions, meta } = useTriggerRow();
  const path = [...meta.path, "where", name];
  const mark = useMarkTarget(path);
  const stops = useDiagnosticsAt(path).some((diagnostic) => diagnostic.class === "stops");
  return (
    <span
      {...mark}
      className={cn(
        "inline-flex items-center gap-1 rounded-md bg-muted px-1.5 align-baseline text-[0.8125rem] leading-5.5 font-medium",
        stops && "bg-destructive/10 text-destructive",
        markedClassName,
      )}
    >
      <DiagnosticMark path={path} />
      {name}
      <span className="font-normal opacity-70">is</span>
      <MatchValueControl name={name} value={value} field={field} />
      <button
        type="button"
        aria-label={`Remove the match on ${name}`}
        className="inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-sm opacity-60 outline-none hover:bg-foreground/10 hover:opacity-100 focus-visible:ring-1 focus-visible:ring-ring [&_svg]:size-3"
        onClick={() => actions.removeIn(["where", name])}
      >
        <RiCloseLine />
      </button>
    </span>
  );
}

interface AddMatch {
  readonly add: (name: string, value: MatchValue) => void;
}

function MatchFieldItem({ field, add }: AddMatch & { field: MatchField }) {
  if (field.values.length === 0) {
    return (
      <DropdownMenuItem onClick={() => add(field.name, field.kind === "number" ? 0 : "")}>
        {field.name}
        <span className="ms-auto ps-4 text-xs text-muted-foreground">{kindWords[field.kind]}</span>
      </DropdownMenuItem>
    );
  }
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        {field.name}
        <span className="ms-auto ps-4 text-xs text-muted-foreground">{kindWords[field.kind]}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-40">
        <DropdownMenuGroup>
          {field.values.map((value) => (
            <DropdownMenuItem key={matchValueText(value)} onClick={() => add(field.name, value)}>
              {matchValueText(value)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}

interface MatchMenu {
  readonly workflow: string | null;
  readonly declared: number;
  readonly free: number;
}

/** The one line at the top of the menu. It says why the menu has no field, when it has none. */
function matchMenuTitle({ workflow, declared, free }: MatchMenu) {
  if (workflow === null) return "Choose the Workflow first";
  if (declared === 0) return `${workflow} declares no result that a match can read`;
  if (free === 0) return "Each field of the result has a match";
  return `The result of ${workflow}`;
}

function AddMatchMenu({ fields }: { fields: ReadonlyArray<MatchField> }) {
  const { state, actions } = useTriggerRow();
  const { where, workflow } = state.trigger;
  const free = fields.filter((field) => !(field.name in where));
  function add(name: string, value: MatchValue) {
    // The first match writes the whole map, so the document gets `where: { field: value }`.
    if (Object.keys(where).length === 0) return actions.set("where", { [name]: value });
    actions.setIn(["where", name], value);
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex cursor-pointer items-center gap-0.5 rounded-sm align-baseline text-[0.8125rem] text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-popup-open:text-foreground [&_svg]:size-3.5">
        <RiAddLine aria-hidden />
        match
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-60">
        <DropdownMenuGroup>
          <DropdownMenuLabel>
            {matchMenuTitle({ workflow, declared: fields.length, free: free.length })}
          </DropdownMenuLabel>
          {free.map((field) => (
            <MatchFieldItem key={field.name} field={field} add={add} />
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** "with verdict is changes-requested and ...", then "+ match". */
export function TriggerMatch() {
  const { state } = useTriggerRow();
  const { meta } = useWorkflowEditor();
  const fields = meta.matchFields(state.trigger.workflow ?? "");
  const matches = Object.entries(state.trigger.where);
  return (
    <>
      {matches.length > 0 && " with "}
      {matches.map(([name, value], position) => (
        <Fragment key={name}>
          {position > 0 && " and "}
          <MatchChip name={name} value={value} field={fields.find((field) => field.name === name)} />
        </Fragment>
      ))}{" "}
      <AddMatchMenu fields={fields} />
    </>
  );
}
