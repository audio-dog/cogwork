// PROTOTYPE — throwaway. The shared parts of the inspector of variant B of the Workflow editor
// prototype (wayfinder ticket #1536): a section, a row for one setting that marks its line in the
// text, the way back to the default, and a select of a catalog. Delete this file with the other
// workflow-editor-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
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
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowGoBackLine, RiCloseLine } from "@remixicon/react";
import type { KeyboardEvent, ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { lineOfSetting, type Problem, problemsAt } from "./workflow-editor-prototype-variant-b-problems";

export function InspectorSection({ children }: { children: ReactNode }) {
  return <section className="flex flex-col gap-2 border-b px-3 py-3 last:border-b-0">{children}</section>;
}

export function SectionHeader({ children }: { children: ReactNode }) {
  return <div className="flex h-6 items-center gap-1">{children}</div>;
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="text-xs font-medium text-muted-foreground">{children}</h2>;
}

/** The line of a setting in the text. A click scrolls the text to it. */
export function LineLink({ path }: { path: FrontMatterPath }) {
  const { state } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const line = lineOfSetting(state.text, path);
  if (line === null) return null;
  return (
    <Button
      size="xs"
      variant="ghost"
      aria-label={`Show line ${line} of the text`}
      className="h-5 px-1 font-mono text-[11px] font-normal text-muted-foreground"
      onClick={() => actions.showLine(line)}
    >
      L{line}
    </Button>
  );
}

/** The handlers that mark the line of a setting while its form control has the pointer or the focus. */
export function useLineMark(path: FrontMatterPath) {
  const { actions } = useDocumentEditor();
  const mark = () => actions.mark(path);
  const clear = () => actions.mark(null);
  return { onMouseEnter: mark, onMouseLeave: clear, onFocus: mark, onBlur: clear };
}

/** One setting: its name, its form control, and the problems of the setting below them. */
export function SettingRow({
  label,
  path,
  children,
}: {
  label: string;
  path: FrontMatterPath;
  children: ReactNode;
}) {
  const lineMark = useLineMark(path);
  return (
    <div className="flex flex-col gap-0.5" {...lineMark}>
      <div className="flex min-h-7 items-center gap-2">
        <span className="w-28 shrink-0 text-xs text-muted-foreground">{label}</span>
        <div className="flex min-w-0 flex-1 items-center gap-1">{children}</div>
      </div>
      <SettingProblems path={path} />
    </div>
  );
}

/** Removes the key from the document, so that the default of the settings applies. */
export function UseDefault({ path }: { path: FrontMatterPath }) {
  const { actions } = useDocumentEditor();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Use the default"
            className="shrink-0 text-muted-foreground"
            onClick={() => actions.removeField(path)}
          />
        }
      >
        <RiArrowGoBackLine />
      </TooltipTrigger>
      <TooltipContent side="top">Use the default</TooltipContent>
    </Tooltip>
  );
}

/** The place of `UseDefault` in a row whose setting is the default, so that the controls have one width. */
export function NoDefault() {
  return <span className="size-6 shrink-0" />;
}

export interface Choice {
  readonly value: string;
  readonly label: string;
}

/** A select of the values of a catalog. With no value, it shows the placeholder. */
export function ChoiceSelect({
  label,
  choices,
  value,
  placeholder,
  className,
  onChoose,
}: {
  label: string;
  choices: ReadonlyArray<Choice>;
  value: string | null;
  placeholder?: string;
  className?: string;
  onChoose: (value: string) => void;
}) {
  return (
    <Select
      items={choices}
      value={value}
      onValueChange={(next) => {
        if (next !== null) onChoose(next);
      }}
    >
      <SelectTrigger size="sm" aria-label={label} className={cn("min-w-0 flex-1 text-xs", className)}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent align="start" alignItemWithTrigger={false} className="min-w-44">
        <SelectGroup>
          {choices.map((choice) => (
            <SelectItem key={choice.value} value={choice.value} className="text-xs">
              {choice.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

/** The value of a select that is not in its catalog stays in the list, so the text and the form agree. */
export const withCurrent = (choices: ReadonlyArray<Choice>, value: string | null): ReadonlyArray<Choice> =>
  value === null || choices.some((choice) => choice.value === value)
    ? choices
    : [...choices, { value, label: value }];

/** A short list of texts, such as the people of a Trigger. Enter adds the text of the field. */
export function NameList({
  label,
  names,
  placeholder,
  className,
  onChange,
}: {
  label: string;
  names: ReadonlyArray<string>;
  placeholder: string;
  className?: string;
  onChange: (names: ReadonlyArray<string>) => void;
}) {
  const add = (field: HTMLInputElement) => {
    const name = field.value.trim();
    field.value = "";
    if (name !== "" && !names.includes(name)) onChange([...names, name]);
  };
  const addWithEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    add(event.currentTarget);
  };
  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {names.map((name) => (
        <Badge key={name} variant="secondary" className="pe-0.5">
          {name}
          <button
            type="button"
            aria-label={`Remove ${name}`}
            className="flex size-3.5 items-center justify-center rounded-full text-muted-foreground hover:bg-foreground/10 hover:text-foreground"
            onClick={() => onChange(names.filter((candidate) => candidate !== name))}
          >
            <RiCloseLine />
          </button>
        </Badge>
      ))}
      <Input
        aria-label={label}
        placeholder={placeholder}
        className="h-6 min-w-20 flex-1 px-2 text-xs md:text-xs"
        onKeyDown={addWithEnter}
        onBlur={(event) => add(event.currentTarget)}
      />
    </div>
  );
}

export function ProblemList({ problems }: { problems: ReadonlyArray<Problem> }) {
  if (problems.length === 0) return null;
  return (
    <ul className="flex flex-col gap-0.5">
      {problems.map((problem) => (
        <li
          key={`${problem.kind}:${problem.message}`}
          className={cn(
            "text-xs",
            problem.kind === "refused" && "text-destructive",
            problem.kind === "stops" && "text-(--wfb-stops)",
            problem.kind === "advice" && "text-muted-foreground",
          )}
        >
          {problem.message}
        </li>
      ))}
    </ul>
  );
}

/** The messages of the problems of one setting and of each setting below it. */
export function SettingProblems({ path }: { path: FrontMatterPath }) {
  const { meta } = useDocumentEditor();
  return <ProblemList problems={problemsAt(meta.problems, path)} />;
}
