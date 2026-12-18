// PROTOTYPE — throwaway. The field of a duration such as `30m` in variant A of the Workflow editor
// (wayfinder ticket #1536): a number and a unit. The interval of a schedule Trigger and the time
// limit use it. Delete this file with the other workflow-editor-prototype files.

import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import type { KeyboardEvent } from "react";

import { durationParts, durationUnits } from "./workflow-editor-prototype-variant-a-trigger-sentence";

const unitItems = durationUnits.map((unit) => ({ value: unit.key, label: unit.many }));

/** Base UI closes a popover on Escape, so Enter in a field of a popover sends Escape. */
export function closePopoverOnEnter(event: KeyboardEvent<HTMLInputElement>) {
  if (event.key !== "Enter") return;
  event.currentTarget.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
}

/**
 * A text with a unit and no number is not a duration, and the save refuses it. The field writes
 * it, so the unit stays while the person types the number again.
 */
export function DurationField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (duration: string) => void;
}) {
  const { count, unit } = durationParts(value);
  return (
    <div className="flex items-center gap-2">
      <Input
        aria-label={label}
        inputMode="numeric"
        placeholder="0"
        className="w-16 tabular-nums"
        value={count}
        onChange={(event) => onChange(`${event.currentTarget.value.replaceAll(/\D/g, "")}${unit.key}`)}
        onKeyDown={closePopoverOnEnter}
      />
      <Select
        items={unitItems}
        value={unit.key}
        onValueChange={(next) => {
          if (next !== null) onChange(`${count}${next}`);
        }}
      >
        <SelectTrigger size="sm" aria-label={`Unit of ${label.toLowerCase()}`} className="h-8 flex-1">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {unitItems.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
}
