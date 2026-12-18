// PROTOTYPE — throwaway. How a `workflows` tool call of the chat agent (WM-70) shows in the timeline
// of a chat thread: a card for a create and for a replace, and one quiet line for each other action
// (wayfinder ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  Card,
  CardAction,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@cogwork/ui/components/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Spinner } from "@cogwork/ui/components/spinner";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiArrowDownSLine,
  RiArrowGoBackLine,
  RiArrowRightSLine,
  RiArrowRightUpLine,
  RiErrorWarningLine,
  RiFlashlightLine,
  RiRobot2Line,
} from "@remixicon/react";
import type { ReactNode } from "react";

import { useChatSession } from "./layout-prototype-chat-context";
import type { ToolCall } from "./layout-prototype-chat-tools";
import { diffCounts, diffHunks, lineDiff } from "./workflow-editor-prototype-chat-diff";
import { DiffView, DocumentText } from "./workflow-editor-prototype-chat-document";
import { documentBefore } from "./workflow-editor-prototype-chat-history";
import { QuietWorkflowsCall } from "./workflow-editor-prototype-chat-quiet";
import type { WorkflowsCreateInput, WorkflowsReplaceInput } from "./workflow-editor-prototype-chat-tool";
import { firstParagraph, settingsLine } from "./workflow-editor-prototype-chat-words";
import { useWorkflowEditor, type WorkflowSummary } from "./workflow-editor-prototype-context";
import { describeTrigger, diagnosticsOf } from "./workflow-editor-prototype-document-check";
import { readWorkflow } from "./workflow-editor-prototype-document-read";

type WorkflowsCall = ToolCall<"workflows">;

const callRuns = (call: WorkflowsCall) => call.output === undefined && !call.failed;

function useWorkflowNamed(name: string) {
  const { meta } = useWorkflowEditor();
  return meta.workflows.find((candidate) => candidate.name === name);
}

/** "On" or "Off" as the Workflow is now. A Workflow that is not there shows that, not a state. */
function StateMark({ workflow }: { workflow: WorkflowSummary | undefined }) {
  if (workflow === undefined) return <span className="text-xs text-muted-foreground">Deleted</span>;
  return (
    <Badge variant="outline" className="gap-1.5 font-normal">
      <span
        aria-hidden
        className={cn("size-1.5 rounded-full", workflow.on ? "bg-success" : "bg-muted-foreground/50")}
      />
      {workflow.on ? "On" : "Off"}
    </Badge>
  );
}

/** The frame of a card of the timeline, as the plan card of the layout prototype. */
function WorkflowCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="min-w-0 px-1 py-0.5">
      <Card className="rounded-2xl bg-card/70">{children}</Card>
    </section>
  );
}

/** What the agent did, the name of the Workflow, and the marks of the card at the right. */
function WorkflowCardHeader({ label, name, children }: { label: string; name: string; children: ReactNode }) {
  return (
    <CardHeader>
      <CardTitle className="flex min-w-0 items-center gap-2 text-sm">
        <Badge variant="secondary">{label}</Badge>
        <h3 className="truncate text-sm font-medium text-foreground">{name}</h3>
      </CardTitle>
      <CardAction className="flex h-5 items-center gap-2">{children}</CardAction>
    </CardHeader>
  );
}

function OpenInEditor({ workflow }: { workflow: WorkflowSummary | undefined }) {
  const { actions } = useWorkflowEditor();
  return (
    <Button
      size="xs"
      variant="outline"
      disabled={workflow === undefined}
      onClick={() => workflow && actions.openWorkflow(workflow.id)}
    >
      Open in the editor
      <RiArrowRightUpLine data-icon="inline-end" />
    </Button>
  );
}

function SummaryLine({ icon: Icon, children }: { icon: typeof RiFlashlightLine; children: ReactNode }) {
  return (
    <li className="flex min-w-0 items-start gap-2 text-sm">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0">{children}</span>
    </li>
  );
}

/** The Diagnostics that stop the Workflow as it is now. A Workflow that runs has none to read. */
function stoppingMessages(workflow: WorkflowSummary | undefined, workflows: ReadonlyArray<WorkflowSummary>) {
  if (workflow === undefined || !workflow.stopped) return [];
  return diagnosticsOf(
    workflow.text,
    workflows.map((candidate) => candidate.text),
  )
    .filter((diagnostic) => diagnostic.class === "stops")
    .map((diagnostic) => diagnostic.message);
}

/** WM-22: the footer of a card whose Workflow a Diagnostic stops. */
function StoppedFooter({ messages }: { messages: ReadonlyArray<string> }) {
  if (messages.length === 0) return null;
  return (
    <CardFooter className="text-warning-foreground items-start gap-2 border-warning/30 bg-warning/10 py-2.5 text-xs">
      <RiErrorWarningLine aria-hidden className="size-4 shrink-0" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium">Stopped. No Run starts.</span>
        {messages.map((message) => (
          <span key={message}>{message}</span>
        ))}
      </div>
    </CardFooter>
  );
}

function DocumentDisclosure({ text, children }: { text: string; children: ReactNode }) {
  return (
    <Collapsible className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1">
        <CollapsibleTrigger
          render={<Button type="button" size="xs" variant="ghost" className="-ms-2 text-muted-foreground" />}
        >
          <RiArrowRightSLine data-icon="inline-start" className="group-data-panel-open/button:hidden" />
          <RiArrowDownSLine data-icon="inline-start" className="hidden group-data-panel-open/button:block" />
          Document
        </CollapsibleTrigger>
        <div className="ms-auto flex items-center gap-1">{children}</div>
      </div>
      <CollapsibleContent>
        <DocumentText text={text} className="max-h-80" />
      </CollapsibleContent>
    </Collapsible>
  );
}

/** WM-70 `create`: what the agent made, as the document says it. The mark and the footer are live. */
function CreatedWorkflowCard({ call, input }: { call: WorkflowsCall; input: WorkflowsCreateInput }) {
  const { meta } = useWorkflowEditor();
  const { view } = readWorkflow(input.text);
  const name = view === null || view.name === "" ? "Untitled" : view.name;
  const workflow = useWorkflowNamed(name);
  const stops = stoppingMessages(workflow, meta.workflows);
  return (
    <WorkflowCard label={`New Workflow: ${name}`}>
      <WorkflowCardHeader label="New Workflow" name={name}>
        {callRuns(call) ? <Spinner className="size-3.5" /> : <StateMark workflow={workflow} />}
      </WorkflowCardHeader>
      <CardContent className="flex flex-col gap-3">
        {view !== null && (
          <ul className="flex flex-col gap-1.5">
            {view.triggers.map((trigger, index) => (
              // A Trigger has no id: its place in the list is its name in a path.
              <SummaryLine key={index} icon={RiFlashlightLine}>
                {describeTrigger(trigger)}
              </SummaryLine>
            ))}
            <SummaryLine icon={RiRobot2Line}>{settingsLine(view, meta.catalogs.threads)}</SummaryLine>
          </ul>
        )}
        {view !== null && (
          <p className="line-clamp-3 border-s-2 border-border ps-3 text-sm text-muted-foreground">
            {firstParagraph(view.body)}
          </p>
        )}
        <DocumentDisclosure text={input.text}>
          <OpenInEditor workflow={workflow} />
        </DocumentDisclosure>
      </CardContent>
      <StoppedFooter messages={stops} />
    </WorkflowCard>
  );
}

/** The change is the last revision of the Workflow, and the person did not accept it or save after it. */
const canUndo = (workflow: WorkflowSummary | undefined, text: string) =>
  workflow !== undefined && workflow.changedByAgent && workflow.text === text;

function changeNote(workflow: WorkflowSummary | undefined, input: WorkflowsReplaceInput, before: string) {
  if (workflow === undefined) return "Deleted";
  if (workflow.text === input.text) return "";
  return workflow.text === before ? "Undone" : "A newer revision exists";
}

/** WM-70 `replace`: the revisions, and the lines that the agent changed. */
function ReplacedWorkflowCard({ call, input }: { call: WorkflowsCall; input: WorkflowsReplaceInput }) {
  const { actions } = useWorkflowEditor();
  const { state } = useChatSession();
  const workflow = useWorkflowNamed(input.workflow);
  const before = documentBefore(state.messages, call.id, input.workflow) ?? "";
  const lines = lineDiff(before, input.text);
  const counts = diffCounts(lines);
  const note = callRuns(call) ? "" : changeNote(workflow, input, before);
  return (
    <WorkflowCard label={`Workflow changed: ${input.workflow}`}>
      <WorkflowCardHeader label="Workflow changed" name={input.workflow}>
        {callRuns(call) && <Spinner className="size-3.5" />}
        <span className="text-xs text-muted-foreground tabular-nums">
          revision {input.revision} → {call.output?.revision ?? input.revision + 1}
        </span>
      </WorkflowCardHeader>
      <CardContent className="flex flex-col gap-3">
        <DiffView hunks={diffHunks(lines, 2)} />
        <div className="flex flex-wrap items-center gap-1">
          <span className="font-mono text-xs tabular-nums">
            <span className="sr-only">
              {counts.added} lines added, {counts.removed} lines removed
            </span>
            <span aria-hidden className="text-success-foreground">
              +{counts.added}
            </span>{" "}
            <span aria-hidden className="text-destructive">
              -{counts.removed}
            </span>
          </span>
          {note !== "" && <span className="ps-2 text-xs text-muted-foreground">{note}</span>}
          <div className="ms-auto flex items-center gap-1">
            <Button
              size="xs"
              variant="ghost"
              disabled={!canUndo(workflow, input.text)}
              onClick={() => workflow && actions.undoAgentChange(workflow.id)}
            >
              <RiArrowGoBackLine data-icon="inline-start" />
              Undo
            </Button>
            <OpenInEditor workflow={workflow} />
          </div>
        </div>
      </CardContent>
    </WorkflowCard>
  );
}

/** One `workflows` tool call in the timeline. */
export function WorkflowsToolRow({ call, live }: { call: WorkflowsCall; live: boolean }) {
  const { input } = call;
  if (input.action === "create") return <CreatedWorkflowCard call={call} input={input} />;
  if (input.action === "replace") return <ReplacedWorkflowCard call={call} input={input} />;
  return <QuietWorkflowsCall call={call} input={input} live={live} />;
}
