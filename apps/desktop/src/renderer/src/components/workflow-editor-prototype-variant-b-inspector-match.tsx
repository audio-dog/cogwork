// PROTOTYPE — throwaway. The settings of a chain Trigger in the inspector of variant B of the
// Workflow editor prototype (wayfinder ticket #1536): the Workflow whose Run ended, how it ended,
// and the picker for the match, made from the result schema of that Workflow (WM-34). Delete this
// file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import { ToggleGroup, ToggleGroupItem } from "@cogwork/ui/components/toggle-group";
import { RiCloseLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import type { MatchField } from "./workflow-editor-prototype-document-check";
import type { MatchValue, TriggerView } from "./workflow-editor-prototype-document-read";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import {
  type Choice,
  ChoiceSelect,
  LineLink,
  SettingProblems,
  SettingRow,
  useLineMark,
  withCurrent,
} from "./workflow-editor-prototype-variant-b-inspector-parts";

interface ChainProps {
  readonly trigger: TriggerView;
  /** The path of the Trigger. */
  readonly path: FrontMatterPath;
}

interface MatchControlProps {
  readonly field: MatchField;
  readonly value: MatchValue | undefined;
  /** `null` removes the field from the match. */
  readonly onMatch: (value: MatchValue | null) => void;
}

// The value of the choice that removes the field from the match.
const anyValue = "*";

const valueLabel = (value: MatchValue) => {
  if (value === true) return "yes";
  return value === false ? "no" : String(value);
};

const valueChoices = (field: MatchField): ReadonlyArray<Choice> => [
  { value: anyValue, label: "any" },
  ...field.values.map((value) => ({ value: String(value), label: valueLabel(value) })),
];

/** A field with a closed list of values, or a yes-or-no field. */
function ChoiceMatch({ field, value, onMatch }: MatchControlProps) {
  const current = value === undefined ? null : String(value);
  const choose = (chosen: string) =>
    onMatch(
      chosen === anyValue ? null : (field.values.find((candidate) => String(candidate) === chosen) ?? chosen),
    );
  return (
    <ChoiceSelect
      label={`Match ${field.name}`}
      choices={withCurrent(valueChoices(field), current)}
      value={current}
      placeholder="any"
      onChoose={choose}
    />
  );
}

function TextMatch({ field, value, onMatch }: MatchControlProps) {
  return (
    <Input
      aria-label={`Match ${field.name}`}
      className="h-7 text-xs md:text-xs"
      placeholder="any"
      value={value === undefined ? "" : String(value)}
      onChange={(event) => onMatch(event.currentTarget.value === "" ? null : event.currentTarget.value)}
    />
  );
}

function NumberMatch({ field, value, onMatch }: MatchControlProps) {
  const write = (text: string) => {
    if (text === "") return onMatch(null);
    if (!Number.isNaN(Number(text))) onMatch(Number(text));
  };
  return (
    <Input
      type="number"
      aria-label={`Match ${field.name}`}
      className="h-7 text-xs md:text-xs"
      placeholder="any"
      value={value === undefined ? "" : String(value)}
      onChange={(event) => write(event.currentTarget.value)}
    />
  );
}

function MatchControl(props: MatchControlProps) {
  if (props.field.kind === "text") return <TextMatch {...props} />;
  if (props.field.kind === "number") return <NumberMatch {...props} />;
  return <ChoiceMatch {...props} />;
}

/** One row of the match: the name of a field, its control, and the Diagnostic that refuses it. */
function MatchLine({ name, path, children }: { name: string; path: FrontMatterPath; children: ReactNode }) {
  const lineMark = useLineMark(path);
  return (
    <li className="flex flex-col gap-0.5" {...lineMark}>
      <div className="flex min-h-7 items-center gap-2">
        <span className="w-24 shrink-0 truncate font-mono text-xs">{name}</span>
        <div className="flex min-w-0 flex-1 items-center gap-1">{children}</div>
      </div>
      <SettingProblems path={path} />
    </li>
  );
}

function FieldMatch({ field, trigger, path }: ChainProps & { field: MatchField }) {
  const { actions } = useDocumentEditor();
  const wherePath = [...path, "where"];
  const fieldPath = [...wherePath, field.name];
  const write = (value: MatchValue | null) => {
    if (value === null) return actions.removeField(fieldPath);
    // The first field of a match is the whole map, so that the document gets `where: { a: b }`.
    if (Object.keys(trigger.where).length === 0) return actions.setField(wherePath, { [field.name]: value });
    actions.setField(fieldPath, value);
  };
  return (
    <MatchLine name={field.name} path={fieldPath}>
      <MatchControl field={field} value={trigger.where[field.name]} onMatch={write} />
    </MatchLine>
  );
}

/** A field of the match that the result does not have. A Diagnostic stops the Workflow for it. */
function UnknownFieldMatch({ name, trigger, path }: ChainProps & { name: string }) {
  const { actions } = useDocumentEditor();
  const fieldPath = [...path, "where", name];
  return (
    <MatchLine name={name} path={fieldPath}>
      <span className="min-w-0 flex-1 truncate font-mono text-xs">{String(trigger.where[name])}</span>
      <Button
        size="icon-xs"
        variant="ghost"
        aria-label={`Remove ${name} from the match`}
        className="text-muted-foreground"
        onClick={() => actions.removeField(fieldPath)}
      >
        <RiCloseLine />
      </Button>
    </MatchLine>
  );
}

function MatchTable({ trigger, path }: ChainProps) {
  const { meta } = useWorkflowEditor();
  const fields = meta.matchFields(trigger.workflow ?? "");
  const unknown = Object.keys(trigger.where).filter((name) => !fields.some((field) => field.name === name));
  const declared = meta.workflows.some((workflow) => workflow.name === trigger.workflow);
  return (
    <div className="flex flex-col gap-1 rounded-md bg-muted/50 p-2">
      <div className="flex h-5 items-center gap-1">
        <span className="text-xs font-medium text-muted-foreground">Match</span>
        {Object.keys(trigger.where).length > 0 && <LineLink path={[...path, "where"]} />}
      </div>
      {declared && fields.length === 0 && (
        <p className="text-xs text-muted-foreground">{trigger.workflow} declares no result</p>
      )}
      <ul className="flex flex-col gap-1">
        {fields.map((field) => (
          <FieldMatch key={field.name} field={field} trigger={trigger} path={path} />
        ))}
        {unknown.map((name) => (
          <UnknownFieldMatch key={name} name={name} trigger={trigger} path={path} />
        ))}
      </ul>
    </div>
  );
}

/** A Run that failed has no value, so its match has no field. */
function FailureMatch({ trigger, path }: ChainProps) {
  const { actions } = useDocumentEditor();
  if (Object.keys(trigger.where).length === 0) return null;
  return (
    <div className="flex items-center gap-2 rounded-md bg-muted/50 p-2 text-xs text-muted-foreground">
      <span className="min-w-0 flex-1">A failure has no value to match</span>
      <Button size="xs" variant="outline" onClick={() => actions.removeField([...path, "where"])}>
        Remove the match
      </Button>
    </div>
  );
}

function RunEndRow({ trigger, path }: ChainProps) {
  const { actions } = useDocumentEditor();
  const resultPath = [...path, "result"];
  const choose = (pressed: ReadonlyArray<string>) => {
    // No key in the document is a result with a value (WM-33).
    if (pressed[0] === "value") actions.removeField(resultPath);
    if (pressed[0] === "failure") actions.setField(resultPath, "failure");
  };
  return (
    <SettingRow label="Ends with" path={resultPath}>
      <ToggleGroup
        size="sm"
        variant="outline"
        spacing={0}
        aria-label="Ends with"
        className="w-full"
        value={[trigger.result ?? "value"]}
        onValueChange={choose}
      >
        <ToggleGroupItem value="value" className="h-7 min-w-0 flex-1 px-1 text-xs aria-pressed:bg-primary/15">
          A value
        </ToggleGroupItem>
        <ToggleGroupItem
          value="failure"
          className="h-7 min-w-0 flex-1 px-1 text-xs aria-pressed:bg-primary/15"
        >
          A failure
        </ToggleGroupItem>
      </ToggleGroup>
    </SettingRow>
  );
}

/** The Workflows that start a Run, but not the open one. */
function WorkflowRow({ trigger, path }: ChainProps) {
  const { state, meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const workflowPath = [...path, "workflow"];
  const names = meta.workflows.flatMap((workflow) =>
    workflow.form === "run" && workflow.id !== state.workflowId
      ? [{ value: workflow.name, label: workflow.name }]
      : [],
  );
  return (
    <>
      <SettingRow label="Workflow" path={workflowPath}>
        <ChoiceSelect
          label="Workflow"
          choices={withCurrent(names, trigger.workflow)}
          value={trigger.workflow}
          placeholder="Choose a Workflow"
          onChoose={(name) => actions.setField(workflowPath, name)}
        />
      </SettingRow>
    </>
  );
}

export function ChainTriggerSettings({ trigger, path }: ChainProps) {
  return (
    <>
      <WorkflowRow trigger={trigger} path={path} />
      <RunEndRow trigger={trigger} path={path} />
      {trigger.result === "failure" ? (
        <FailureMatch trigger={trigger} path={path} />
      ) : (
        <MatchTable trigger={trigger} path={path} />
      )}
    </>
  );
}
