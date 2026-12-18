// PROTOTYPE — throwaway. The two controls of a Trigger row that are not words of its sentence, in
// variant A of the Workflow editor (wayfinder ticket #1536): the filters as toggles after the
// sentence, and who can start a Run for a GitHub Trigger at the end of the row (WM-30). Delete
// this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiCheckLine, RiShieldUserLine } from "@remixicon/react";
import { useRef } from "react";

import type { TriggerFilter } from "./workflow-editor-prototype-catalog";
import type { TriggerView } from "./workflow-editor-prototype-document-read";
import { closePopoverOnEnter } from "./workflow-editor-prototype-variant-a-duration";
import { useTriggerRow } from "./workflow-editor-prototype-variant-a-trigger-context";
import { partClassName } from "./workflow-editor-prototype-variant-a-trigger-parts";

/** The dot between the sentence and a part that is not a word of the sentence. */
function PartDivider() {
  return (
    <span aria-hidden className="mx-1.5 text-muted-foreground/50">
      ·
    </span>
  );
}

const inSentence = (label: string) => `${label.charAt(0).toLowerCase()}${label.slice(1)}`;

const filtersText = (filters: ReadonlyArray<TriggerFilter>) =>
  filters.length === 0 ? "no filter" : filters.map((filter) => inSentence(filter.label)).join(", ");

/** The filters of an issue Trigger. A filter that is off is not in the document. */
export function FiltersPart() {
  const { state, actions } = useTriggerRow();
  const available = state.trigger.entry?.filters ?? [];
  const active = available.filter((filter) => state.trigger.filters.includes(filter.key));
  function toggle(key: string, on: boolean) {
    const stays = (filter: TriggerFilter) => (filter.key === key ? on : active.includes(filter));
    const next = available.flatMap((filter) => (stays(filter) ? [filter.key] : []));
    if (next.length === 0) return actions.remove("filters");
    actions.set("filters", next);
  }
  return (
    <>
      <PartDivider />
      <DropdownMenu>
        <DropdownMenuTrigger className={partClassName({ quiet: active.length === 0, missing: false })}>
          {filtersText(active)}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-auto min-w-64">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Filters</DropdownMenuLabel>
            {available.map((filter) => (
              <DropdownMenuCheckboxItem
                key={filter.key}
                checked={active.includes(filter)}
                onCheckedChange={(on) => toggle(filter.key, on)}
              >
                {filter.label}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}

type StartedBy = TriggerView["startedBy"];

const peopleOf = (startedBy: StartedBy): ReadonlyArray<string> =>
  startedBy === null || startedBy === "write-access" || startedBy === "anyone" ? [] : startedBy.people;

function startedByText(startedBy: StartedBy) {
  if (startedBy === "anyone") return "Each person";
  const people = peopleOf(startedBy);
  return people.length === 0 ? "A person with write access" : people.join(", ");
}

function StartedByOption({
  selected,
  onSelect,
  children,
}: {
  selected: boolean;
  onSelect: () => void;
  children: string;
}) {
  return (
    <Button
      size="sm"
      variant="ghost"
      aria-pressed={selected}
      className="justify-between font-normal"
      onClick={onSelect}
    >
      {children}
      {selected && <RiCheckLine data-icon="inline-end" />}
    </Button>
  );
}

/**
 * Who can start a Run for a GitHub Trigger, at the end of the row. With no value in the document
 * it is only an icon, because each GitHub Trigger has the same default. A person with write access
 * is the default, so that choice removes the key. The names go in as the person types them: a list
 * with no name is the default again.
 */
export function StartedByControl() {
  const { state, actions } = useTriggerRow();
  const namesRef = useRef<HTMLInputElement>(null);
  const { startedBy } = state.trigger;
  const people = peopleOf(startedBy);
  function changePeople(typed: string) {
    const names = typed.split(",").flatMap((name) => (name.trim() === "" ? [] : [name.trim()]));
    if (names.length === 0) return actions.remove("started-by");
    actions.set("started-by", { people: names });
  }
  function clearNames() {
    if (namesRef.current) namesRef.current.value = "";
  }
  function chooseWriteAccess() {
    clearNames();
    actions.remove("started-by");
  }
  function chooseEachPerson() {
    clearNames();
    actions.set("started-by", "anyone");
  }
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger
          render={
            <PopoverTrigger
              render={
                <Button
                  size="xs"
                  variant="ghost"
                  aria-label={`Who can start a Run: ${startedByText(startedBy)}`}
                  className={cn("max-w-48 px-1.5", startedBy === null && "text-muted-foreground")}
                />
              }
            />
          }
        >
          <RiShieldUserLine />
          {startedBy !== null && <span className="min-w-0 truncate">{startedByText(startedBy)}</span>}
        </TooltipTrigger>
        <TooltipContent side="top">Who can start a Run: {startedByText(startedBy)}</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" className="w-72 gap-1.5">
        <span className="px-1 text-xs font-medium text-muted-foreground">Who can start a Run</span>
        <StartedByOption
          selected={startedBy === null || startedBy === "write-access"}
          onSelect={chooseWriteAccess}
        >
          A person with write access
        </StartedByOption>
        <StartedByOption selected={startedBy === "anyone"} onSelect={chooseEachPerson}>
          Each person
        </StartedByOption>
        <Input
          ref={namesRef}
          aria-label="Named people"
          placeholder="Named people: octocat, hubot"
          defaultValue={people.join(", ")}
          onChange={(event) => changePeople(event.currentTarget.value)}
          onKeyDown={closePopoverOnEnter}
        />
      </PopoverContent>
    </Popover>
  );
}
