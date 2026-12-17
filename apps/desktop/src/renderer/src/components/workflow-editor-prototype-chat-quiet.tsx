// PROTOTYPE — throwaway. The quiet lines of the `workflows` tool calls that have no card: list,
// read, turn on, turn off and delete (wayfinder ticket #1536). They look as the tool calls of the
// work log of the layout prototype. Delete this file with the other workflow-editor-prototype files.

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { cn } from "@cogwork/ui/lib/utils";
import { RiDeleteBinLine, RiNodeTree, RiToggleLine } from "@remixicon/react";
import type { ReactNode } from "react";

import type { ToolCall } from "./layout-prototype-chat-tools";
import {
  DisclosureChevron,
  focusRing,
  type IconComponent,
  ShimmerText,
  useRowClassName,
  WorkIcon,
  WorkLogLine,
} from "./layout-prototype-work-log-visual-system";
import { DocumentText } from "./workflow-editor-prototype-chat-document";
import type {
  WorkflowsDiagnostic,
  WorkflowsOutput,
  WorkflowsQuietInput,
} from "./workflow-editor-prototype-chat-tool";

type WorkflowsCall = ToolCall<"workflows">;

const callRuns = (call: WorkflowsCall) => call.output === undefined && !call.failed;

const detailsClassName = "ms-7 mt-0.5 mb-1.5 flex flex-col gap-1.5 pb-2 text-xs text-muted-foreground";

/** A call whose line opens what the Tool gave back. */
function OpenableLine({
  icon,
  label,
  live,
  children,
}: {
  icon: IconComponent;
  label: string;
  live: boolean;
  children: ReactNode;
}) {
  const rowClassName = useRowClassName();
  return (
    <Collapsible className={rowClassName} data-tool-call="workflows">
      <CollapsibleTrigger
        className={cn("group/call flex w-full min-w-0 cursor-pointer text-left", focusRing)}
      >
        <WorkLogLine
          icon={<WorkIcon icon={icon} />}
          label={live ? <ShimmerText>{label}</ShimmerText> : label}
          trailing={<DisclosureChevron group="call" />}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="cursor-auto">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function PlainLine({ icon, label, live }: { icon: IconComponent; label: string; live: boolean }) {
  const rowClassName = useRowClassName();
  return (
    <div className={rowClassName} data-tool-call="workflows">
      <WorkLogLine
        icon={<WorkIcon icon={icon} />}
        label={live ? <ShimmerText>{label}</ShimmerText> : label}
      />
    </div>
  );
}

function ListedWorkflows({ call, live }: { call: WorkflowsCall; live: boolean }) {
  const workflows = call.output?.workflows ?? [];
  const label = callRuns(call) ? "Listing the Workflows" : `Listed ${workflows.length} Workflows`;
  return (
    <OpenableLine icon={RiNodeTree} label={label} live={live}>
      <ul className={cn(detailsClassName, "gap-0.5")}>
        {workflows.map((workflow) => (
          <li key={workflow.name} className="flex min-w-0 items-baseline gap-2">
            <span className="min-w-0 truncate text-foreground/85">{workflow.name}</span>
            <span className="shrink-0">{workflow.on ? "On" : "Off"}</span>
            <span className="shrink-0 tabular-nums">revision {workflow.revision}</span>
          </li>
        ))}
      </ul>
    </OpenableLine>
  );
}

const stops = (diagnostic: WorkflowsDiagnostic) => diagnostic.class === "stops";

const stoppedWords = (count: number) =>
  count === 1 ? "1 Diagnostic stops it" : `${count} Diagnostics stop it`;

function readLabel(name: string, output: WorkflowsOutput | undefined) {
  if (output === undefined) return `Reading ${name}`;
  const stopping = (output.diagnostics ?? []).filter(stops).length;
  return stopping === 0 ? `Read ${name}` : `Read ${name} · ${stoppedWords(stopping)}`;
}

/** WM-70 `read`: the text, the on / off, the revision, and the Diagnostics. */
function ReadWorkflow({ call, name, live }: { call: WorkflowsCall; name: string; live: boolean }) {
  const { output } = call;
  return (
    <OpenableLine icon={RiNodeTree} label={readLabel(name, output)} live={live}>
      {output !== undefined && (
        <div className={detailsClassName}>
          <p className="flex items-baseline gap-2">
            <span>{output.on === true ? "On" : "Off"}</span>
            <span className="tabular-nums">revision {output.revision ?? 0}</span>
          </p>
          {(output.diagnostics ?? []).map((diagnostic) => (
            <p key={diagnostic.message} className={cn(stops(diagnostic) && "text-warning-foreground")}>
              {stops(diagnostic) ? "Stops" : "Advice"}: {diagnostic.message}
            </p>
          ))}
          {output.text !== undefined && <DocumentText text={output.text} className="max-h-64" />}
        </div>
      )}
    </OpenableLine>
  );
}

type StateChange = Exclude<WorkflowsQuietInput, { readonly action: "list" | "read" }>;

function stateChangeLabel(input: StateChange, runs: boolean) {
  switch (input.action) {
    case "turn-on":
      return runs ? `Turning on ${input.workflow}` : `Turned on ${input.workflow}`;
    case "turn-off":
      return runs ? `Turning off ${input.workflow}` : `Turned off ${input.workflow}`;
    case "delete":
      return runs ? `Deleting ${input.workflow}` : `Deleted ${input.workflow}`;
  }
}

/** One line of the work log for a `workflows` call that is not a create or a replace. */
export function QuietWorkflowsCall({
  call,
  input,
  live,
}: {
  call: WorkflowsCall;
  input: WorkflowsQuietInput;
  live: boolean;
}) {
  if (input.action === "list") return <ListedWorkflows call={call} live={live} />;
  if (input.action === "read") return <ReadWorkflow call={call} name={input.workflow} live={live} />;
  return (
    <PlainLine
      icon={input.action === "delete" ? RiDeleteBinLine : RiToggleLine}
      label={stateChangeLabel(input, callRuns(call))}
      live={live}
    />
  );
}
