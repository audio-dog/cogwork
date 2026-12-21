// PROTOTYPE — throwaway. The sentence of a chain Trigger in the reading view of variant C of the
// Workflow editor: the Workflow that it follows, how that Run ended, and the picker for the match
// on the result (WM-34, wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Fragment } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { FrontMatterPath } from "./workflow-editor-prototype-document";
import type { MatchField } from "./workflow-editor-prototype-document-check";
import type { MatchValue, TriggerView } from "./workflow-editor-prototype-document-read";
import { addedMark, Changed, diagnosticsAt, removedMark } from "./workflow-editor-prototype-variant-c-marks";
import { useTriggerRow } from "./workflow-editor-prototype-variant-c-page-when-context";
import { chainEndWords } from "./workflow-editor-prototype-variant-c-sentence";
import { ChoiceValue, TextValue } from "./workflow-editor-prototype-variant-c-values";

const chainEnds = [
  { value: "value", label: "Ended with a value" },
  { value: "failure", label: "Failed" },
];

interface MatchProps {
  /** The path of the match in the document: the Trigger, `where`, and the field. */
  readonly path: FrontMatterPath;
  readonly name: string;
  readonly value: MatchValue;
  /** `undefined`: the result of the Workflow has no field with this name. */
  readonly field: MatchField | undefined;
}

function RemoveMatchItem({ path }: { path: FrontMatterPath }) {
  const { actions } = useWorkflowEditor();
  return (
    <DropdownMenuGroup>
      <DropdownMenuItem onClick={() => actions.removeField(path)}>Remove this match</DropdownMenuItem>
    </DropdownMenuGroup>
  );
}

/** The value of a field with a closed list: a menu of the values that the field can have. */
function ListedMatchValue({ path, name, value, field }: MatchProps) {
  const { actions, meta } = useWorkflowEditor();
  const values = field?.values ?? [];
  const choose = (text: string) => {
    const chosen = values.find((candidate) => `${candidate}` === text);
    if (chosen !== undefined) actions.setField(path, chosen);
  };
  return (
    <ChoiceValue
      label={`Value of ${name}`}
      text={`${value}`}
      tone={diagnosticsAt(meta.diagnostics, path).length > 0 ? "warned" : "plain"}
      value={`${value}`}
      choices={values.map((candidate) => ({ value: `${candidate}`, label: `${candidate}` }))}
      onChoose={choose}
    >
      {values.length > 0 && <DropdownMenuSeparator />}
      <RemoveMatchItem path={path} />
    </ChoiceValue>
  );
}

/** The value of a field that holds a text or a number: a person types it. */
function TypedMatchValue({ path, name, value, field }: MatchProps) {
  const { actions } = useWorkflowEditor();
  const number = field?.kind === "number";
  return (
    <TextValue
      label={`Value of ${name}`}
      text={value === "" ? "a text" : `${value}`}
      tone={value === "" ? "quiet" : "plain"}
      value={`${value}`}
      type={number ? "number" : "text"}
      onWrite={(text) => actions.setField(path, number ? Number(text) : text)}
    />
  );
}

function MatchValueControl(props: MatchProps) {
  const closed = props.field === undefined || props.field.values.length > 0;
  return closed ? <ListedMatchValue {...props} /> : <TypedMatchValue {...props} />;
}

const firstValueOf = (field: MatchField): MatchValue => field.values[0] ?? (field.kind === "number" ? 0 : "");

/** "+ match": the fields of the result that the Trigger does not match yet. */
function AddMatch({ fields }: { fields: ReadonlyArray<MatchField> }) {
  const { actions } = useWorkflowEditor();
  const { trigger, index } = useTriggerRow().placed;
  const path = ["triggers", index, "where"];
  const add = (field: MatchField) => {
    // The document module writes the first match as the whole map, so that it stays on one line.
    if (Object.keys(trigger.where).length === 0) {
      actions.setField(path, { [field.name]: firstValueOf(field) });
      return;
    }
    actions.setField([...path, field.name], firstValueOf(field));
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="ms-1.5 cursor-pointer rounded-sm text-xs whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 aria-expanded:text-foreground">
        + match
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>A field of the result of {trigger.workflow}</DropdownMenuLabel>
          {fields.map((field) => (
            <DropdownMenuItem key={field.name} onClick={() => add(field)}>
              <span className="font-mono text-xs">{field.name}</span>
              <span className="ms-auto ps-4 text-xs text-muted-foreground">
                {field.values.length > 0 ? field.values.join(", ") : field.kind}
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const earlierValueOf = (earlier: TriggerView | null, name: string, value: MatchValue) => {
  if (earlier === null || !(name in earlier.where)) return null;
  return earlier.where[name] === value ? null : `${earlier.where[name]}`;
};

/** The matches of the earlier revision that the chat agent removed. */
function RemovedMatches() {
  const { placed, earlier } = useTriggerRow();
  const { trigger } = placed;
  const removed = Object.entries(earlier?.where ?? {}).filter(([name]) => !(name in trigger.where));
  return removed.map(([name, value]) => (
    <Fragment key={name}>
      {" "}
      <del className={removedMark}>
        when {name} is {`${value}`}
      </del>
    </Fragment>
  ));
}

/** "verdict is changes-requested". A match that the chat agent added has the mark on the whole clause. */
function MatchClause({ match }: { match: MatchProps }) {
  const { earlier } = useTriggerRow();
  const clause = (
    <>
      {match.name} is{" "}
      <Changed earlier={earlierValueOf(earlier, match.name, match.value)}>
        <MatchValueControl {...match} />
      </Changed>
    </>
  );
  if (earlier === null || match.name in earlier.where) return clause;
  return <ins className={addedMark}>{clause}</ins>;
}

function Matches() {
  const { meta } = useWorkflowEditor();
  const { trigger, index } = useTriggerRow().placed;
  const fields = trigger.workflow === null ? [] : meta.matchFields(trigger.workflow);
  return Object.entries(trigger.where).map(([name, value], place) => (
    <Fragment key={name}>
      {place === 0 ? ", when " : " and "}
      <MatchClause
        match={{
          path: ["triggers", index, "where", name],
          name,
          value,
          field: fields.find((candidate) => candidate.name === name),
        }}
      />
    </Fragment>
  ));
}

/** "A Run of Review ended, when verdict is changes-requested." */
export function ChainSentence() {
  const { actions, meta } = useWorkflowEditor();
  const { placed, earlier } = useTriggerRow();
  const { trigger, index } = placed;
  const path = ["triggers", index];
  const fields = trigger.workflow === null ? [] : meta.matchFields(trigger.workflow);
  const free = fields.filter((field) => !(field.name in trigger.where));
  const followed = meta.workflows.filter(
    (workflow) => workflow.form === "run" && workflow.name !== meta.view?.name,
  );
  const setEnd = (end: string) => {
    if (end === "failure") {
      actions.setField([...path, "result"], "failure");
      return;
    }
    actions.removeField([...path, "result"]);
  };
  const end = chainEndWords(trigger);
  const earlierEnd = earlier === null ? end : chainEndWords(earlier);
  const earlierWorkflow = earlier === null ? trigger.workflow : earlier.workflow;
  return (
    <>
      A Run of{" "}
      <Changed earlier={earlierWorkflow === trigger.workflow ? null : (earlierWorkflow ?? "")}>
        <ChoiceValue
          label="Workflow"
          text={trigger.workflow ?? "a Workflow"}
          tone={diagnosticsAt(meta.diagnostics, [...path, "workflow"]).length > 0 ? "warned" : "plain"}
          value={trigger.workflow ?? ""}
          choices={followed.map((workflow) => ({ value: workflow.name, label: workflow.name }))}
          onChoose={(name) => actions.setField([...path, "workflow"], name)}
        />
      </Changed>{" "}
      <Changed earlier={earlierEnd === end ? null : earlierEnd}>
        <ChoiceValue
          label="End of the Run"
          text={end}
          value={trigger.result ?? "value"}
          choices={chainEnds}
          onChoose={setEnd}
        />
      </Changed>
      <Matches />
      <RemovedMatches />.{free.length > 0 && <AddMatch fields={free} />}
    </>
  );
}
