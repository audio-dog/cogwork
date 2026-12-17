// PROTOTYPE — throwaway. The values of a sentence that a person corrects by hand in the reading
// view of variant C of the Workflow editor: a quiet text button that opens the control for that one
// value (wayfinder ticket #1536). Delete this file with the other workflow-editor-prototype files.

import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { cn } from "@cogwork/ui/lib/utils";
import type { ReactNode } from "react";

import { warningText } from "./workflow-editor-prototype-variant-c-marks";

/** `quiet`: the document does not set the value, so the default shows. `warned`: a Diagnostic names it. */
export type ValueTone = "plain" | "quiet" | "warned";

const valueButton =
  "inline cursor-pointer rounded-sm text-start underline decoration-dotted underline-offset-[0.3em] outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/60 aria-expanded:bg-muted";

export const valueClassName = (tone: ValueTone) =>
  cn(
    valueButton,
    tone === "plain" && "decoration-foreground/35 hover:decoration-foreground/70",
    tone === "quiet" && "text-muted-foreground decoration-muted-foreground/50",
    tone === "warned" && cn(warningText, "decoration-current decoration-wavy"),
  );

export interface Choice {
  readonly value: string;
  readonly label: string;
}

/** A value with a closed list: a menu of the choices, and the menu items of the children below them. */
export function ChoiceValue({
  label,
  text,
  tone = "plain",
  value,
  choices,
  onChoose,
  children,
}: {
  /** What the value is, for a screen reader: "Harness". */
  label: string;
  text: string;
  tone?: ValueTone;
  value: string;
  choices: ReadonlyArray<Choice>;
  onChoose: (value: string) => void;
  children?: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${label}: ${text}`} className={valueClassName(tone)}>
        {text}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-44">
        <DropdownMenuRadioGroup value={value} onValueChange={onChoose}>
          {choices.map((choice) => (
            <DropdownMenuRadioItem key={choice.value} value={choice.value} closeOnClick>
              {choice.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export interface Check {
  readonly key: string;
  readonly label: string;
  readonly checked: boolean;
}

/** A value that is a list: a menu with a check for each item. The menu stays open after a click. */
export function ChecksValue({
  label,
  text,
  tone = "plain",
  checks,
  onToggle,
}: {
  label: string;
  text: string;
  tone?: ValueTone;
  checks: ReadonlyArray<Check>;
  onToggle: (key: string) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={`${label}: ${text}`} className={valueClassName(tone)}>
        {text}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-44">
        <DropdownMenuGroup>
          {checks.map((check) => (
            <DropdownMenuCheckboxItem
              key={check.key}
              checked={check.checked}
              closeOnClick={false}
              onCheckedChange={() => onToggle(check.key)}
            >
              {check.label}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * A value that a person types: a label, a time, a text of a match. Each key writes the document.
 * An empty field writes nothing, so a person can clear the field and type a new value.
 */
export function TextValue({
  label,
  text,
  tone = "plain",
  value,
  type = "text",
  onWrite,
}: {
  label: string;
  text: string;
  tone?: ValueTone;
  value: string;
  type?: "text" | "time" | "number";
  onWrite: (value: string) => void;
}) {
  return (
    <Popover>
      <PopoverTrigger aria-label={`${label}: ${text}`} className={valueClassName(tone)}>
        {text}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-1.5">
        <Input
          aria-label={label}
          type={type}
          defaultValue={value}
          onChange={(event) => {
            if (event.target.value !== "") onWrite(event.target.value);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
