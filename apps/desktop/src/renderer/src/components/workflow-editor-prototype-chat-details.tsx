// PROTOTYPE — throwaway. WM-60, AU-03: a chat thread shows the Workflows that send a message to it.
// The section of the thread details card, and the sender of a message that a Trigger sent (wayfinder
// ticket #1536). Delete this file with the other workflow-editor-prototype files.

import { cn } from "@cogwork/ui/lib/utils";
import { RiCalendarScheduleLine } from "@remixicon/react";

import type { MessageAnnotation } from "./layout-prototype-chat-scripts";
import {
  DetailsSection,
  HintTooltip,
  iconClass,
  rowControl,
  statusText,
} from "./layout-prototype-chrome-details-section";
import { usePrototype } from "./layout-prototype-context";
import { useWorkflowEditor, type WorkflowSummary } from "./workflow-editor-prototype-context";
import { readWorkflow } from "./workflow-editor-prototype-document-read";

/** The Workflows of the message form that send to this chat thread. */
export function useThreadWorkflows(threadId: string) {
  const { meta } = useWorkflowEditor();
  return meta.workflows.filter(
    (workflow) => workflow.form === "message" && readWorkflow(workflow.text).view?.sendsTo === threadId,
  );
}

function ThreadWorkflowRow({ workflow }: { workflow: WorkflowSummary }) {
  const { actions } = useWorkflowEditor();
  return (
    <HintTooltip
      title={`${workflow.name} · ${workflow.sentence}`}
      hint="Open in the editor"
      trigger={
        <button type="button" className={rowControl} onClick={() => actions.openWorkflow(workflow.id)}>
          <RiCalendarScheduleLine aria-hidden className={iconClass} />
          <span className="shrink-0">{workflow.name}</span>
          <span className="min-w-0 flex-1 truncate font-normal text-muted-foreground">
            {workflow.sentence}
          </span>
          {!workflow.on && <span className={cn(statusText, "text-muted-foreground")}>Off</span>}
        </button>
      }
    />
  );
}

export function ThreadWorkflowsSection({
  workflows,
  className,
}: {
  workflows: ReadonlyArray<WorkflowSummary>;
  className?: string;
}) {
  return (
    <DetailsSection title="Workflows" className={className}>
      <ul aria-label="Workflows that send to this thread" className="m-0 list-none p-0">
        {workflows.map((workflow) => (
          <li key={workflow.id}>
            <ThreadWorkflowRow workflow={workflow} />
          </li>
        ))}
      </ul>
    </DetailsSection>
  );
}

/**
 * The sender of a message that a Trigger sent: the name of its Workflow and the sentence of its
 * Trigger. The schedule of the script shows when the Workflow is not there. A message whose script
 * names no Workflow keeps the sender "Automation".
 */
export function useTriggerSender(automation: MessageAnnotation["automation"]) {
  const { meta, actions } = useWorkflowEditor();
  const prototype = usePrototype();
  const name = automation?.workflow;
  if (name === undefined) {
    return { label: "Automation", open: () => prototype.actions.showSurface("workflows") };
  }
  const workflow = meta.workflows.find((candidate) => candidate.name === name);
  return {
    label: `${name} · ${workflow?.sentence ?? automation?.trigger ?? ""}`,
    open: () => actions.openWorkflowNamed(name),
  };
}
