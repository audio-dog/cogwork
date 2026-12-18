// PROTOTYPE — throwaway. The list editor of the result fields in the "More" popover of variant A
// of the Workflow editor (wayfinder ticket #1536, WM-34): the name of a field, its kind, and if
// the result needs it. Delete this file with the other workflow-editor-prototype files.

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
import { Toggle } from "@cogwork/ui/components/toggle";
import { RiAddLine, RiCloseLine } from "@remixicon/react";
import type { FocusEvent, KeyboardEvent } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { DiagnosticMark } from "./workflow-editor-prototype-variant-a-diagnostic";
import {
  addFieldEdits,
  kindEdits,
  removeFieldEdits,
  renameFieldEdits,
  requiredEdits,
  type ResultField,
  resultKinds,
  type ResultOutline,
  resultOutlineOf,
  valuesEdits,
} from "./workflow-editor-prototype-variant-a-result-fields";
import { useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

/** A field of the list writes when the person leaves it, and Enter leaves it. */
function leaveOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key === "Enter") event.currentTarget.blur();
}

interface FieldRow {
  readonly field: ResultField;
  readonly outline: ResultOutline;
}

/** A name that is empty, or that a second field has, goes back to the name of the field. */
function FieldName({ field, outline }: FieldRow) {
  const writes = useSettingWrites();
  function rename(event: FocusEvent<HTMLInputElement>) {
    const next = event.currentTarget.value.trim();
    if (next === field.name) return;
    if (next === "" || next in outline.properties) {
      event.currentTarget.value = field.name;
      return;
    }
    writes.apply(renameFieldEdits(outline, field.name, next));
  }
  return (
    <Input
      aria-label="Name of the field"
      className="h-7 min-w-0 flex-1 font-mono text-xs md:text-xs"
      defaultValue={field.name}
      onBlur={rename}
      onKeyDown={leaveOnEnter}
    />
  );
}

function FieldKind({ field }: { field: ResultField }) {
  const writes = useSettingWrites();
  if (field.kind === "other") {
    return <span className="w-32 shrink-0 px-2 text-xs text-muted-foreground">A list or an object</span>;
  }
  return (
    <Select
      items={resultKinds}
      value={field.kind}
      onValueChange={(kind) => {
        if (kind !== null) writes.apply(kindEdits(field.name, kind));
      }}
    >
      <SelectTrigger size="sm" aria-label={`Kind of ${field.name}`} className="w-32 shrink-0 text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          {resultKinds.map((kind) => (
            <SelectItem key={kind.value} value={kind.value}>
              {kind.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

/** The values of "one of a list", with a comma between them. */
function FieldValues({ field }: { field: ResultField }) {
  const writes = useSettingWrites();
  function change(event: FocusEvent<HTMLInputElement>) {
    const values = event.currentTarget.value
      .split(",")
      .flatMap((value) => (value.trim() === "" ? [] : [value.trim()]));
    writes.apply(valuesEdits(field.name, values));
  }
  return (
    <Input
      aria-label={`Values of ${field.name}`}
      placeholder="approved, changes-requested"
      className="h-7 font-mono text-xs md:text-xs"
      defaultValue={field.values.join(", ")}
      onBlur={change}
      onKeyDown={leaveOnEnter}
    />
  );
}

function ResultFieldRow({ field, outline }: FieldRow) {
  const writes = useSettingWrites();
  return (
    <li className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <FieldName key={field.name} field={field} outline={outline} />
        <FieldKind field={field} />
        <Toggle
          size="sm"
          pressed={field.required}
          className="h-7 px-2 text-xs font-normal text-muted-foreground aria-pressed:font-medium aria-pressed:text-foreground"
          onPressedChange={(on) => writes.apply(requiredEdits(outline, field.name, on))}
        >
          Required
        </Toggle>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={`Remove the field ${field.name}`}
          className="text-muted-foreground"
          onClick={() => writes.apply(removeFieldEdits(outline, field.name))}
        >
          <RiCloseLine />
        </Button>
      </div>
      {field.kind === "enum" && <FieldValues key={field.values.join(",")} field={field} />}
    </li>
  );
}

/**
 * The result of the Workflow as a list of fields. A chain Trigger of a second Workflow reads the
 * fields that are a text, a number, a yes-or-no value or one of a list.
 */
export function ResultSetting() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const result = meta.view?.result ?? null;
  const outline = resultOutlineOf(result);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        Result
        <DiagnosticMark path={["result"]} />
        <Button
          size="xs"
          variant="ghost"
          className="ms-auto text-muted-foreground"
          onClick={() => writes.apply(addFieldEdits(outline, result !== null))}
        >
          <RiAddLine data-icon="inline-start" />
          Field
        </Button>
      </div>
      {outline.fields.length === 0 ? (
        <span className="text-xs text-muted-foreground">This Workflow declares no result.</span>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {outline.fields.map((field) => (
            <ResultFieldRow key={field.name} field={field} outline={outline} />
          ))}
        </ul>
      )}
    </div>
  );
}
