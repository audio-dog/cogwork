// PROTOTYPE — throwaway. The sections of the review page of an import that do not show the agent:
// the name, what starts the Workflow, what it needs, what it tells the agent, and the Diagnostics
// (wayfinder ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Input } from "@cogwork/ui/components/input";
import { Label } from "@cogwork/ui/components/label";
import { RadioGroup, RadioGroupItem } from "@cogwork/ui/components/radio-group";
import { cn } from "@cogwork/ui/lib/utils";
import { RiFlashlightLine, RiPlugLine } from "@remixicon/react";
import { useId } from "react";

import { MentionedText } from "./workflow-editor-prototype-chat-document";
import { mcpServerStateLabels } from "./workflow-editor-prototype-data";
import {
  describeTrigger,
  type Diagnostic,
  type Requirement,
} from "./workflow-editor-prototype-document-check";
import type { TriggerView, WorkflowView } from "./workflow-editor-prototype-document-read";
import { useWorkflowImport } from "./workflow-editor-prototype-import-context";
import { ReviewSection, Warning } from "./workflow-editor-prototype-import-parts";

/**
 * WM-05: a Workflow has the name of the file. The import makes a copy with a new name. A replace by
 * a person has no action in the prototype, so that choice does not work.
 */
export function NameChoice() {
  const { state, actions, meta } = useWorkflowImport();
  const copyId = useId();
  const replaceId = useId();
  if (meta.nameTaken === undefined) return null;
  return (
    <ReviewSection title="Name">
      <Warning>A Workflow with the name {meta.sourceName} exists.</Warning>
      <RadioGroup value="copy" aria-label="What the import does" className="gap-2.5 ps-6">
        <div className="flex min-h-7 items-center gap-2.5">
          <RadioGroupItem id={copyId} value="copy" />
          <Label htmlFor={copyId} className="shrink-0 font-normal">
            Import as a copy
          </Label>
          <Input
            aria-label="The name of the copy"
            aria-invalid={!meta.nameFree}
            value={state.copyName}
            spellCheck={false}
            className="h-7 w-64"
            onChange={(event) => actions.setCopyName(event.target.value)}
          />
        </div>
        <div className="flex min-h-7 items-center gap-2.5" title="Not in this prototype">
          <RadioGroupItem id={replaceId} value="replace" disabled />
          <Label htmlFor={replaceId} className="font-normal opacity-50">
            Replace {meta.sourceName}
          </Label>
        </div>
      </RadioGroup>
    </ReviewSection>
  );
}

/** WM-30: who can start a Run with a GitHub Trigger. With no `started-by`: a person with write access. */
const startedByWords = (startedBy: TriggerView["startedBy"]) => {
  if (startedBy === null || startedBy === "write-access")
    return "A person with write access can start a Run.";
  if (startedBy === "anyone") return "Each person can start a Run.";
  return `${startedBy.people.join(", ")} can start a Run.`;
};

const filterWords = (trigger: TriggerView) =>
  trigger.filters
    .map((key) => trigger.entry?.filters.find((filter) => filter.key === key)?.label ?? key)
    .join(" · ");

function TriggerRow({ trigger }: { trigger: TriggerView }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      <RiFlashlightLine aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span>{describeTrigger(trigger)}</span>
        {trigger.filters.length > 0 && (
          <span className="text-muted-foreground">Only when: {filterWords(trigger)}</span>
        )}
        {trigger.entry?.startedBy === true && (
          <span className="text-muted-foreground">{startedByWords(trigger.startedBy)}</span>
        )}
      </div>
    </li>
  );
}

export function TriggersSection({ view }: { view: WorkflowView }) {
  return (
    <ReviewSection title="What starts it">
      <ul className="flex flex-col gap-2.5">
        {view.triggers.map((trigger, index) => (
          // A Trigger has no id: its place in the list is its name in a path.
          <TriggerRow key={index} trigger={trigger} />
        ))}
      </ul>
    </ReviewSection>
  );
}

const requirementState = (requirement: Requirement) =>
  requirement.state === "unknown" ? "Not on this machine" : mcpServerStateLabels[requirement.state];

function RequirementRow({ requirement }: { requirement: Requirement }) {
  const ready = requirement.state === "ready";
  return (
    <li className="flex items-start gap-2 text-sm">
      <RiPlugLine aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
        <span>{requirement.label}</span>
        <span className={cn(ready ? "text-muted-foreground" : "text-warning-foreground")}>
          {requirementState(requirement)}
        </span>
        {!ready && <span className="text-muted-foreground">No Run starts until it is ready.</span>}
      </div>
    </li>
  );
}

/** WM-25, AM-09: `requires` lists only MCP servers, and a Run does not start when one is not ready. */
export function RequirementsSection() {
  const { meta } = useWorkflowImport();
  return (
    <ReviewSection title="What it needs">
      {meta.requirements.length === 0 && <p className="text-sm text-muted-foreground">No MCP server</p>}
      {meta.requirements.length > 0 && (
        <ul className="flex flex-col gap-2">
          {meta.requirements.map((requirement) => (
            <RequirementRow key={requirement.name} requirement={requirement} />
          ))}
        </ul>
      )}
    </ReviewSection>
  );
}

export function InstructionsSection({ view }: { view: WorkflowView }) {
  return (
    <ReviewSection title={view.form === "message" ? "What it sends" : "What it tells the agent"}>
      <MentionedText body={view.body} className="rounded-xl border bg-card/60 px-4 py-3" />
    </ReviewSection>
  );
}

function DiagnosticRow({ diagnostic }: { diagnostic: Diagnostic }) {
  const stops = diagnostic.class === "stops";
  return (
    <li className="flex items-start gap-2 text-sm">
      <Badge variant={stops ? "destructive" : "outline"} className="mt-px">
        {stops ? "Stops" : "Advice"}
      </Badge>
      <span className="min-w-0">
        {diagnostic.message}
        {diagnostic.line !== null && (
          <span className="text-muted-foreground tabular-nums"> · line {diagnostic.line}</span>
        )}
      </span>
    </li>
  );
}

const diagnosticKey = (diagnostic: Diagnostic) => `${diagnostic.path.join(".")}:${diagnostic.message}`;

/** WM-22: the Diagnostics that stop the Workflow first, then the advice. */
export function DiagnosticsSection() {
  const { meta } = useWorkflowImport();
  const stops = meta.diagnostics.filter((diagnostic) => diagnostic.class === "stops");
  const advice = meta.diagnostics.filter((diagnostic) => diagnostic.class === "advice");
  if (meta.diagnostics.length === 0) return null;
  return (
    <ReviewSection title="Diagnostics">
      {stops.length > 0 && (
        <Warning>No Run starts until the Workflow has no Diagnostic that stops it.</Warning>
      )}
      <ul className="flex flex-col gap-2">
        {[...stops, ...advice].map((diagnostic) => (
          <DiagnosticRow key={diagnosticKey(diagnostic)} diagnostic={diagnostic} />
        ))}
      </ul>
    </ReviewSection>
  );
}
