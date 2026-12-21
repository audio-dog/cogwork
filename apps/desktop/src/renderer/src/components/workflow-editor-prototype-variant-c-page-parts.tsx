// PROTOTYPE — throwaway. The parts "Needs" and "Result" of the reading view of variant C of the
// Workflow editor, and the sentence of a Workflow that sends a message (wayfinder ticket #1536).
// Delete this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";
import { RiErrorWarningFill, RiPlugLine } from "@remixicon/react";
import { Fragment } from "react";

import { chainTrigger } from "./workflow-editor-prototype-catalog";
import { useWorkflowEditor, type WorkflowSummary } from "./workflow-editor-prototype-context";
import { mcpServerStateLabels, mentionsIn } from "./workflow-editor-prototype-data";
import type { Requirement } from "./workflow-editor-prototype-document-check";
import { readWorkflow, type WorkflowView } from "./workflow-editor-prototype-document-read";
import { earlierWords, requirementRows, resultRows } from "./workflow-editor-prototype-variant-c-changes";
import { useVariantC, useWorkflowView } from "./workflow-editor-prototype-variant-c-context";
import type { DiffRow } from "./workflow-editor-prototype-variant-c-diff";
import {
  addedBlock,
  addedMark,
  Changed,
  DiagnosticMark,
  diagnosticsAt,
  PartHeading,
  removedBlock,
  removedMark,
  warningText,
} from "./workflow-editor-prototype-variant-c-marks";
import { ChoiceValue } from "./workflow-editor-prototype-variant-c-values";
import { type ResultField, threadWords } from "./workflow-editor-prototype-variant-c-words";

// ---------------------------------------------------------------------------------------------
// Needs: the required MCP servers (WM-25, AM-09)
// ---------------------------------------------------------------------------------------------

const notReadyWords = (requirement: Requirement) => {
  if (requirement.state === "needs-sign-in") return `${requirement.label} needs sign-in.`;
  if (requirement.state === "unknown") return `No MCP server has the name ${requirement.name}.`;
  return `${requirement.label} is not connected.`;
};

const connectLabel = (requirement: Requirement) =>
  requirement.state === "needs-sign-in" ? "Sign in" : "Connect";

function ReadyRequirement({ requirement, className }: { requirement: Requirement; className?: string }) {
  return (
    <li className={cn("flex items-center gap-2.5", className)}>
      <RiPlugLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span>{requirement.label}</span>
      <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <span aria-hidden className="size-1.5 rounded-full bg-success" />
        {mcpServerStateLabels.ready}
      </span>
    </li>
  );
}

/** AM-09: a Run does not start while a required MCP server is not ready. */
function WaitingRequirement({ requirement, className }: { requirement: Requirement; className?: string }) {
  return (
    <li className={className}>
      <div className="flex items-start gap-2.5 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2">
        <RiErrorWarningFill aria-hidden className={cn("mt-0.5 size-4 shrink-0", warningText)} />
        <p className="min-w-0 flex-1">
          <span className="font-medium">{notReadyWords(requirement)}</span> A Run does not start until it is
          ready.
        </p>
        {requirement.state !== "unknown" && (
          <Button size="xs" variant="outline" className="shrink-0">
            {connectLabel(requirement)}
          </Button>
        )}
      </div>
    </li>
  );
}

function RequirementRow({ row }: { row: DiffRow<string> }) {
  const { meta } = useWorkflowEditor();
  if (row.kind === "removed") {
    return (
      <li className={cn("flex items-center gap-2.5", removedBlock)}>
        <RiPlugLine aria-hidden className="size-4 shrink-0" />
        {meta.catalogs.servers.find((server) => server.name === row.before)?.label ?? row.before}
      </li>
    );
  }
  const requirement = meta.requirements.find((candidate) => candidate.name === row.after);
  if (requirement === undefined) return null;
  const className = cn(row.kind === "added" && addedBlock);
  if (requirement.state === "ready")
    return <ReadyRequirement requirement={requirement} className={className} />;
  return (
    <WaitingRequirement requirement={requirement} className={cn(className, row.kind === "added" && "py-2")} />
  );
}

/** Advice: the instructions name an MCP server that `requires` does not list. */
function UnrequiredServer({ name }: { name: string }) {
  const { actions, meta } = useWorkflowEditor();
  const label = meta.catalogs.servers.find((server) => server.name === name)?.label ?? name;
  const advice = diagnosticsAt(meta.diagnostics, ["requires"]).filter((diagnostic) =>
    diagnostic.message.includes(`"${name}"`),
  );
  return (
    <li className="flex items-center gap-2.5 text-muted-foreground">
      <DiagnosticMark diagnostics={advice} />
      <p className="min-w-0 flex-1">The instructions name {label}, and the Workflow does not require it.</p>
      <Button size="xs" variant="ghost" className="shrink-0" onClick={() => actions.requireServer(name)}>
        Require it
      </Button>
    </li>
  );
}

const unrequiredServers = (view: WorkflowView) =>
  mentionsIn(view.body).flatMap((mention) =>
    mention.kind === "server" && !view.requires.includes(mention.name) ? [mention.name] : [],
  );

export function NeedsPart() {
  const { meta } = useVariantC();
  const view = useWorkflowView();
  const rows = requirementRows(meta.previous, view);
  const unrequired = unrequiredServers(view);
  if (rows.length === 0 && unrequired.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <PartHeading>Needs</PartHeading>
      <ul className="flex flex-col gap-1.5">
        {rows.map((row) => (
          <RequirementRow key={row.kind === "removed" ? `before:${row.before}` : row.after} row={row} />
        ))}
        {unrequired.map((name) => (
          <UnrequiredServer key={name} name={name} />
        ))}
      </ul>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Result: the fields of the result schema (WM-34), and the Workflows that chain on this one
// ---------------------------------------------------------------------------------------------

function ResultFieldWords({ field }: { field: ResultField }) {
  return (
    <>
      <span className="font-mono text-[0.85em]">{field.name}</span>: {field.words}
    </>
  );
}

function ResultRow({ row }: { row: DiffRow<ResultField> }) {
  if (row.kind === "removed") {
    return (
      <li className={removedBlock}>
        <ResultFieldWords field={row.before} />
      </li>
    );
  }
  if (row.kind === "added") {
    return (
      <li className={addedBlock}>
        <ResultFieldWords field={row.after} />
      </li>
    );
  }
  if (row.kind === "same") {
    return (
      <li>
        <ResultFieldWords field={row.after} />
      </li>
    );
  }
  return (
    <li>
      <span className="font-mono text-[0.85em]">{row.after.name}</span>:{" "}
      <del className={removedMark}>{row.before.words}</del> <ins className={addedMark}>{row.after.words}</ins>
    </li>
  );
}

const chainsOn = (workflow: WorkflowSummary, name: string) =>
  readWorkflow(workflow.text).view?.triggers.some(
    (trigger) => trigger.when === chainTrigger && trigger.workflow === name,
  ) === true;

function UsedBy({ workflows }: { workflows: ReadonlyArray<WorkflowSummary> }) {
  const { actions } = useWorkflowEditor();
  if (workflows.length === 0) return null;
  return (
    <p className="text-muted-foreground">
      Used by:{" "}
      {workflows.map((workflow, place) => (
        <Fragment key={workflow.id}>
          {place > 0 && ", "}
          <button
            type="button"
            className="cursor-pointer rounded-sm text-foreground underline decoration-foreground/30 underline-offset-[0.3em] outline-none hover:decoration-foreground/70 focus-visible:ring-2 focus-visible:ring-ring/60"
            onClick={() => actions.openWorkflow(workflow.id)}
          >
            {workflow.name}
          </button>
        </Fragment>
      ))}
    </p>
  );
}

export function ResultPart() {
  const { state, meta } = useWorkflowEditor();
  const variant = useVariantC();
  const view = useWorkflowView();
  const rows = resultRows(variant.meta.previous, view);
  const advice = diagnosticsAt(meta.diagnostics, ["result"]);
  const usedBy = meta.workflows.filter(
    (workflow) => workflow.id !== state.workflowId && chainsOn(workflow, view.name),
  );
  if (rows.length === 0 && usedBy.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <PartHeading>Result</PartHeading>
      {rows.length > 0 && (
        <ul className="flex flex-col gap-1">
          {rows.map((row) => (
            <ResultRow
              key={row.kind === "removed" ? `before:${row.before.name}` : row.after.name}
              row={row}
            />
          ))}
        </ul>
      )}
      {view.result === null && (
        <p className="flex items-center gap-2 text-muted-foreground">
          <DiagnosticMark diagnostics={advice} />
          The Workflow declares no result.
        </p>
      )}
      <UsedBy workflows={usedBy} />
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// The message form (WM-04): the chat thread that gets the message
// ---------------------------------------------------------------------------------------------

const sessionChoices = [
  { value: "new", label: "In a new session" },
  { value: "same", label: "In the session that the thread has" },
];

const sessionWords = (newSession: boolean) => (newSession ? "in a new session" : "in the same session");

/** "Sends this message to {thread title}, in a new session." */
export function SendsToPart() {
  const { actions, meta } = useWorkflowEditor();
  const { previous } = useVariantC().meta;
  const view = useWorkflowView();
  const earlierSession = earlierWords(previous, view, "newSession");
  const setSession = (session: string) => {
    if (session === "new") {
      actions.setField(["new-session"], true);
      return;
    }
    actions.removeField(["new-session"]);
  };
  return (
    <p>
      {"Sends this message to "}
      <Changed earlier={earlierWords(previous, view, "sendsTo")}>
        <ChoiceValue
          label="Chat thread"
          text={threadWords(view)}
          value={view.sendsTo ?? ""}
          choices={meta.catalogs.threads.map((thread) => ({ value: thread.id, label: thread.title }))}
          onChoose={(id) => actions.setField(["sends-to"], id)}
        />
      </Changed>
      {", "}
      <Changed earlier={earlierSession === null ? null : sessionWords(earlierSession === "on")}>
        <ChoiceValue
          label="Session"
          text={sessionWords(view.newSession)}
          tone={view.newSession ? "plain" : "quiet"}
          value={view.newSession ? "new" : "same"}
          choices={sessionChoices}
          onChoose={setSession}
        />
      </Changed>
      .
    </p>
  );
}
