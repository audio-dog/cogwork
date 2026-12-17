// PROTOTYPE — throwaway. The Result section of the inspector of variant B of the Workflow editor
// prototype (wayfinder ticket #1536): a small editor of the fields of the result, which writes the
// JSON Schema to `result` (WM-34), and the Workflows that start after this one. Delete this file
// with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Checkbox } from "@cogwork/ui/components/checkbox";
import { Input } from "@cogwork/ui/components/input";
import { RiAddLine, RiCloseLine } from "@remixicon/react";
import type { FocusEvent, KeyboardEvent } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import {
  ChoiceSelect,
  InspectorSection,
  LineLink,
  NameList,
  ProblemList,
  SectionHeader,
  SectionTitle,
  useLineMark,
} from "./workflow-editor-prototype-variant-b-inspector-parts";
import { problemsAt } from "./workflow-editor-prototype-variant-b-problems";
import {
  type ResultField,
  resultFieldsOf,
  type ResultKind,
  typeNameOf,
  withFieldAdded,
  withFieldKind,
  withFieldRemoved,
  withFieldRenamed,
  withFieldRequired,
  withFieldValues,
  workflowsAfter,
} from "./workflow-editor-prototype-variant-b-result";

interface FieldProps {
  readonly field: ResultField;
  readonly index: number;
  readonly fields: ReadonlyArray<ResultField>;
}

const kindChoices = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "yes-no", label: "Yes or no" },
  { value: "enum", label: "One of a list" },
];

const kinds = new Map<string, ResultKind>([
  ["number", "number"],
  ["yes-no", "yes-no"],
  ["enum", "enum"],
]);

const kindOf = (value: string): ResultKind => kinds.get(value) ?? "text";

/** The name goes to the document when the field loses the focus, so each key is not a new field. */
function FieldName({ field, index, fields }: FieldProps) {
  const { state } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const rename = (event: FocusEvent<HTMLInputElement>) => {
    const name = event.currentTarget.value.trim();
    const taken = fields.some((other) => other.name === name);
    if (name === "" || taken) {
      event.currentTarget.value = field.name;
      return;
    }
    actions.write(withFieldRenamed(state.text, fields, index, name));
  };
  const leaveWithEnter = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
  };
  return (
    <Input
      // The key gives the field the name of the document after a write of the text.
      key={field.name}
      aria-label="Name of the field"
      className="h-7 min-w-0 flex-1 font-mono text-xs md:text-xs"
      defaultValue={field.name}
      onBlur={rename}
      onKeyDown={leaveWithEnter}
    />
  );
}

function FieldKind({ field }: { field: ResultField }) {
  const { state } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  if (field.kind === "other") {
    return <span className="w-28 shrink-0 px-2 text-xs text-muted-foreground">{typeNameOf(field)}</span>;
  }
  return (
    <ChoiceSelect
      label="Kind of the field"
      className="w-28 flex-none"
      choices={kindChoices}
      value={field.kind}
      onChoose={(kind) => actions.write(withFieldKind(state.text, field, kindOf(kind)))}
    />
  );
}

function FieldRow({ field, index, fields }: FieldProps) {
  const { state } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  const lineMark = useLineMark(["result", "properties", field.name]);
  return (
    <li className="flex flex-col gap-1" {...lineMark}>
      <div className="flex items-center gap-1">
        <FieldName field={field} index={index} fields={fields} />
        <FieldKind field={field} />
        <span className="flex w-8 shrink-0 justify-center">
          <Checkbox
            aria-label={`${field.name} is required`}
            checked={field.required}
            onCheckedChange={(required) =>
              actions.write(withFieldRequired(state.text, fields, field.name, required))
            }
          />
        </span>
        <Button
          size="icon-xs"
          variant="ghost"
          aria-label={`Remove ${field.name}`}
          className="shrink-0 text-muted-foreground"
          onClick={() => actions.write(withFieldRemoved(state.text, fields, field.name))}
        >
          <RiCloseLine />
        </Button>
      </div>
      {field.kind === "enum" && (
        <NameList
          className="pr-15"
          label={`A value of ${field.name}`}
          names={field.values}
          placeholder="Add a value"
          onChange={(values) => actions.write(withFieldValues(state.text, field, values))}
        />
      )}
    </li>
  );
}

function FieldColumns() {
  return (
    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
      <span className="min-w-0 flex-1 px-2">Name</span>
      <span className="w-28 shrink-0 px-2">Kind</span>
      <span className="w-8 shrink-0 text-center">Req.</span>
      <span className="w-6 shrink-0" />
    </div>
  );
}

/** WM-33: the Workflows that start when a Run of this Workflow ends. They read this result. */
function UsedBy({ view }: { view: WorkflowView }) {
  const { actions, meta } = useWorkflowEditor();
  const after = workflowsAfter(meta.workflows, view.name);
  if (after.length === 0) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
      Used by:
      {after.map((workflow) => (
        <Button
          key={workflow.id}
          size="xs"
          variant="link"
          className="h-auto p-0"
          onClick={() => actions.openWorkflow(workflow.id)}
        >
          {workflow.name}
        </Button>
      ))}
    </p>
  );
}

export function ResultSection({ view }: { view: WorkflowView }) {
  const { state } = useWorkflowEditor();
  const { actions, meta } = useDocumentEditor();
  const fields = resultFieldsOf(view.result);
  return (
    <InspectorSection>
      <SectionHeader>
        <SectionTitle>Result</SectionTitle>
        <LineLink path={["result"]} />
        <div className="ml-auto">
          <Button
            size="xs"
            variant="ghost"
            onClick={() => actions.write(withFieldAdded(state.text, view.result))}
          >
            <RiAddLine data-icon="inline-start" />
            Add a field
          </Button>
        </div>
      </SectionHeader>
      {fields.length === 0 && <p className="px-2 text-xs text-muted-foreground">No result</p>}
      {fields.length > 0 && <FieldColumns />}
      <ul className="flex flex-col gap-1">
        {fields.map((field, index) => (
          // The place is the key: a field keeps its row, and the focus, when its name changes.
          <FieldRow key={index} field={field} index={index} fields={fields} />
        ))}
      </ul>
      <ProblemList problems={problemsAt(meta.problems, ["result"])} />
      <UsedBy view={view} />
    </InspectorSection>
  );
}
