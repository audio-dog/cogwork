// PROTOTYPE — throwaway. The Triggers section of the inspector of variant B of the Workflow editor
// prototype (wayfinder ticket #1536): one card for each Trigger with its parameters as form
// controls, and the grouped catalog to add one. Each control writes the front matter. Delete this
// file with the other workflow-editor-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import { Checkbox } from "@cogwork/ui/components/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { RiAddLine, RiCloseLine } from "@remixicon/react";
import * as Predicate from "effect/Predicate";

import { chainTrigger, type TriggerEntry, type TriggerParameter } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath, FrontMatterValue } from "./workflow-editor-prototype-document";
import type { TriggerView, WorkflowView } from "./workflow-editor-prototype-document-read";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { ChainTriggerSettings } from "./workflow-editor-prototype-variant-b-inspector-match";
import {
  ChoiceSelect,
  InspectorSection,
  LineLink,
  NameList,
  ProblemList,
  SectionHeader,
  SectionTitle,
  SettingRow,
  useLineMark,
} from "./workflow-editor-prototype-variant-b-inspector-parts";
import { problemsAt } from "./workflow-editor-prototype-variant-b-problems";

interface ParameterProps {
  readonly parameter: TriggerParameter;
  readonly trigger: TriggerView;
  /** The path of the Trigger. */
  readonly path: FrontMatterPath;
}

const textOf = (trigger: TriggerView, name: string) => {
  const value = trigger.parameters[name];
  return Predicate.isString(value) ? value : "";
};

const inputTypes = new Map([
  ["time-of-day", "time"],
  ["date-time", "datetime-local"],
]);

const placeholders = new Map([["duration", "30m"]]);

/** A text, an interval, a time of day or a date: the document has the text of the field. */
function TextParameter({ parameter, trigger, path }: ParameterProps) {
  const { actions } = useDocumentEditor();
  const settingPath = [...path, parameter.name];
  const type = inputTypes.get(parameter.kind) ?? "text";
  const write = (value: string) => {
    // A time field gives an empty text while a part of the time is not there.
    if (value === "" && type !== "text") return;
    if (value === "" && !parameter.required) return actions.removeField(settingPath);
    actions.setField(settingPath, value);
  };
  return (
    <SettingRow label={parameter.label} path={settingPath}>
      <Input
        type={type}
        aria-label={parameter.label}
        className="h-7 text-xs md:text-xs"
        placeholder={placeholders.get(parameter.kind)}
        value={textOf(trigger, parameter.name)}
        onChange={(event) => write(event.currentTarget.value)}
      />
    </SettingRow>
  );
}

// The document has 0 for Sunday. The row starts on Monday.
const weekdays = [
  { day: 1, letter: "M", name: "Monday" },
  { day: 2, letter: "T", name: "Tuesday" },
  { day: 3, letter: "W", name: "Wednesday" },
  { day: 4, letter: "T", name: "Thursday" },
  { day: 5, letter: "F", name: "Friday" },
  { day: 6, letter: "S", name: "Saturday" },
  { day: 0, letter: "S", name: "Sunday" },
];

/** No day in the document is each day. */
function WeekdaysParameter({ parameter, trigger, path }: ParameterProps) {
  const { actions } = useDocumentEditor();
  const settingPath = [...path, parameter.name];
  const value = trigger.parameters[parameter.name];
  const days = Array.isArray(value) ? value.filter(Predicate.isNumber) : [];
  const write = (pressed: ReadonlyArray<string>) => {
    if (pressed.length === 0) return actions.removeField(settingPath);
    actions.setField(
      settingPath,
      pressed.map(Number).toSorted((left, right) => left - right),
    );
  };
  return (
    <SettingRow label={parameter.label} path={settingPath}>
      <ToggleGroup
        multiple
        size="sm"
        variant="outline"
        spacing={0}
        aria-label={parameter.label}
        className="w-full"
        value={days.map(String)}
        onValueChange={write}
      >
        {weekdays.map((weekday) => (
          <ToggleGroupItem
            key={weekday.day}
            value={String(weekday.day)}
            aria-label={weekday.name}
            className="h-7 min-w-0 flex-1 px-0 text-xs aria-pressed:bg-primary/15"
          >
            {weekday.letter}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </SettingRow>
  );
}

function ParameterRow(props: ParameterProps) {
  if (props.parameter.kind === "weekdays") return <WeekdaysParameter {...props} />;
  return <TextParameter {...props} />;
}

function FilterRow({
  trigger,
  path,
  filter,
}: {
  trigger: TriggerView;
  path: FrontMatterPath;
  filter: { key: string; label: string };
}) {
  const { actions } = useDocumentEditor();
  const filtersPath = [...path, "filters"];
  const lineMark = useLineMark(filtersPath);
  const at = trigger.filters.indexOf(filter.key);
  const write = (checked: boolean) => {
    if (checked) return actions.setField(filtersPath, [...trigger.filters, filter.key]);
    actions.removeField([...filtersPath, at]);
  };
  return (
    <label className="flex min-h-6 items-center gap-2 text-xs" {...lineMark}>
      <Checkbox checked={at !== -1} onCheckedChange={write} />
      {filter.label}
    </label>
  );
}

const startedByChoices = [
  { value: "write-access", label: "Write access" },
  { value: "people", label: "Named people" },
  { value: "anyone", label: "Each person" },
];

const peopleOf = (startedBy: TriggerView["startedBy"]) =>
  startedBy === null || Predicate.isString(startedBy) ? null : startedBy.people;

/** SP-08: a GitHub Trigger says who can start a Run. No key is a person with write access. */
function StartedByRow({ trigger, path }: { trigger: TriggerView; path: FrontMatterPath }) {
  const { actions } = useDocumentEditor();
  const settingPath = [...path, "started-by"];
  const people = peopleOf(trigger.startedBy);
  const chosen = Predicate.isString(trigger.startedBy) ? trigger.startedBy : null;
  const writePeople = (names: ReadonlyArray<string>) => {
    if (names.length === 0) return actions.removeField(settingPath);
    actions.setField(settingPath, { people: [...names] });
  };
  const choose = (value: string) => {
    if (value === "write-access") return actions.removeField(settingPath);
    // The first name is an example: a list of people with no name does not decode.
    const next: FrontMatterValue = value === "people" ? { people: ["octocat"] } : value;
    actions.setField(settingPath, next);
  };
  return (
    <>
      <SettingRow label="Who can start" path={settingPath}>
        <ChoiceSelect
          label="Who can start a Run"
          choices={startedByChoices}
          value={people === null ? chosen : "people"}
          placeholder="Write access"
          onChoose={choose}
        />
      </SettingRow>
      {people !== null && (
        <NameList
          className="pl-30"
          label="A person who can start a Run"
          names={people}
          placeholder="GitHub login"
          onChange={writePeople}
        />
      )}
    </>
  );
}

function TriggerSettings({
  entry,
  trigger,
  path,
}: {
  entry: TriggerEntry;
  trigger: TriggerView;
  path: FrontMatterPath;
}) {
  if (entry.key === chainTrigger) return <ChainTriggerSettings trigger={trigger} path={path} />;
  return (
    <>
      {entry.parameters.map((parameter) => (
        <ParameterRow key={parameter.name} parameter={parameter} trigger={trigger} path={path} />
      ))}
      {entry.filters.map((filter) => (
        <FilterRow key={filter.key} trigger={trigger} path={path} filter={filter} />
      ))}
      {entry.startedBy && <StartedByRow trigger={trigger} path={path} />}
    </>
  );
}

/** WM-31: a condition gives a checked end, and an occurrence fires one time. */
function TriggerFacts({ entry }: { entry: TriggerEntry }) {
  return (
    <div className="flex items-center gap-1">
      <Badge variant="secondary">{entry.kind === "condition" ? "Condition" : "Occurrence"}</Badge>
      {entry.system !== null && <Badge variant="outline">{entry.system}</Badge>}
    </div>
  );
}

/** The keys of a Trigger that have a row with a form control in its card. */
const rowKeysOf = (entry: TriggerEntry | null): ReadonlyArray<string | number | undefined> =>
  entry === null
    ? []
    : [
        ...entry.parameters.map((parameter) => parameter.name),
        ...(entry.startedBy ? ["started-by"] : []),
        ...(entry.match ? ["where"] : []),
      ];

function TriggerCard({ trigger, index }: { trigger: TriggerView; index: number }) {
  const { actions, meta } = useDocumentEditor();
  const path = ["triggers", index];
  const lineMark = useLineMark(path);
  // A problem of a setting that has a row is at that row. The card has the other ones.
  const rows = rowKeysOf(trigger.entry);
  const problems = problemsAt(meta.problems, path).filter((problem) => !rows.includes(problem.path[2]));
  return (
    <li className="flex flex-col gap-1.5 rounded-lg border bg-card p-2">
      <div className="flex items-center gap-1" {...lineMark}>
        <span className="min-w-0 flex-1 truncate text-xs font-medium">
          {trigger.entry?.label ?? (trigger.when === "" ? "No Trigger" : trigger.when)}
        </span>
        <LineLink path={path} />
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label="Remove the Trigger"
          className="text-muted-foreground"
          onClick={() => actions.removeField(path)}
        >
          <RiCloseLine />
        </Button>
      </div>
      {trigger.entry !== null && <TriggerFacts entry={trigger.entry} />}
      {trigger.entry !== null && <TriggerSettings entry={trigger.entry} trigger={trigger} path={path} />}
      <ProblemList problems={problems} />
    </li>
  );
}

const seedValues = new Map<string, FrontMatterValue>([
  ["interval", "1h"],
  ["label", "ready-for-agent"],
  ["bot", "cursor[bot]"],
]);

const seedValue = (parameter: TriggerParameter, workflowName: string): FrontMatterValue => {
  if (parameter.kind === "workflow") return workflowName;
  if (parameter.kind === "date-time") return "2027-01-04T09:00";
  return seedValues.get(parameter.name) ?? "09:00";
};

/** A new Trigger has a value for each parameter that it must have, so that the text decodes. */
const seedOf = (entry: TriggerEntry, workflowName: string): FrontMatterValue =>
  Object.fromEntries([
    ["when", entry.key],
    ...entry.parameters.flatMap((parameter): ReadonlyArray<readonly [string, FrontMatterValue]> =>
      parameter.required ? [[parameter.name, seedValue(parameter, workflowName)]] : [],
    ),
  ]);

function AddTriggerMenu({ view }: { view: WorkflowView }) {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  // WM-04: a Workflow that sends a message has only schedule Triggers.
  const groups = view.form === "message" ? ["Schedule"] : meta.catalogs.triggerGroups;
  const firstWorkflow = meta.workflows.find(
    (workflow) => workflow.form === "run" && workflow.name !== view.name,
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="xs" variant="ghost" />}>
        <RiAddLine data-icon="inline-start" />
        Add a Trigger
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-72">
        {groups.map((group) => (
          <DropdownMenuGroup key={group}>
            <DropdownMenuLabel>{group}</DropdownMenuLabel>
            {meta.catalogs.triggers
              .filter((entry) => entry.group === group)
              .map((entry) => (
                <DropdownMenuItem
                  key={entry.key}
                  onClick={() =>
                    actions.setField(
                      ["triggers", view.triggers.length],
                      seedOf(entry, firstWorkflow?.name ?? ""),
                    )
                  }
                >
                  {entry.label}
                  {entry.system !== null && <DropdownMenuShortcut>{entry.system}</DropdownMenuShortcut>}
                </DropdownMenuItem>
              ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TriggersSection({ view }: { view: WorkflowView }) {
  const { meta } = useDocumentEditor();
  const ownProblems = problemsAt(meta.problems, ["triggers"]).filter((problem) => problem.path.length === 1);
  return (
    <InspectorSection>
      <SectionHeader>
        <SectionTitle>Triggers</SectionTitle>
        <LineLink path={["triggers"]} />
        <div className="ml-auto">
          <AddTriggerMenu view={view} />
        </div>
      </SectionHeader>
      <ul className="flex flex-col gap-2">
        {view.triggers.map((trigger, index) => (
          // A Trigger has no id: its place in the list is its name in a path.
          <TriggerCard key={index} trigger={trigger} index={index} />
        ))}
      </ul>
      <ProblemList problems={ownProblems} />
    </InspectorSection>
  );
}
