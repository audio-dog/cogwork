// PROTOTYPE — throwaway. The list of the Definitions tab: one row for each Workflow document, with
// "New" and "Import" (wayfinder ticket #1536). Delete this file with the other
// workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@cogwork/ui/components/item";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiAddLine, RiErrorWarningLine, RiUploadLine } from "@remixicon/react";

import { useWorkflowEditor, type WorkflowSummary } from "./workflow-editor-prototype-context";

function NewWorkflowMenu() {
  const { actions } = useWorkflowEditor();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="xs" variant="ghost" />}>
        <RiAddLine data-icon="inline-start" />
        New
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuItem onClick={() => actions.createWorkflow("run")}>Start a Run</DropdownMenuItem>
          <DropdownMenuItem onClick={() => actions.createWorkflow("message")}>
            Send a message to a thread
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ListHeading() {
  const { actions, meta } = useWorkflowEditor();
  return (
    <div className="flex items-center gap-1.5 pt-2 pr-2 pb-1 pl-3 text-xs font-medium text-muted-foreground">
      Workflows
      <span className="tabular-nums opacity-60">{meta.workflows.length}</span>
      <div className="ml-auto flex items-center gap-0.5">
        <NewWorkflowMenu />
        <Button size="xs" variant="ghost" onClick={actions.openImport}>
          <RiUploadLine data-icon="inline-start" />
          Import
        </Button>
      </div>
    </div>
  );
}

function StoppedMark() {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span aria-label="Stopped" className="text-warning-foreground flex [&_svg]:size-4" />}
      >
        <RiErrorWarningLine />
      </TooltipTrigger>
      <TooltipContent side="top">A Diagnostic stops this Workflow</TooltipContent>
    </Tooltip>
  );
}

function WorkflowRow({ workflow }: { workflow: WorkflowSummary }) {
  const { state, actions } = useWorkflowEditor();
  const open = state.workflowId === workflow.id && !state.importOpen;
  return (
    <Item
      size="xs"
      variant={open ? "muted" : "default"}
      render={
        <button type="button" aria-label={workflow.name} onClick={() => actions.openWorkflow(workflow.id)} />
      }
      className="text-start hover:bg-muted/50"
    >
      <ItemContent className="min-w-0">
        <ItemTitle className="w-full">
          <span className="truncate">{workflow.name}</span>
        </ItemTitle>
        <ItemDescription className="line-clamp-1">
          {workflow.sentence}
          {workflow.triggerCount > 1 && ` +${workflow.triggerCount - 1}`}
        </ItemDescription>
      </ItemContent>
      <ItemActions>
        {workflow.stopped && <StoppedMark />}
        {!workflow.on && <span className="text-xs text-muted-foreground">Off</span>}
      </ItemActions>
    </Item>
  );
}

export function WorkflowList() {
  const { meta } = useWorkflowEditor();
  return (
    <div className="flex flex-col pb-3">
      <ListHeading />
      <ItemGroup className="px-1">
        {meta.workflows.map((workflow) => (
          <WorkflowRow key={workflow.id} workflow={workflow} />
        ))}
      </ItemGroup>
    </div>
  );
}
