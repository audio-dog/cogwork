// PROTOTYPE — throwaway. The top bar of variant B of the Workflow editor prototype (wayfinder
// ticket #1536): the name from the text, the on / off switch, the last Run, the revision, the save
// control with its refusal and its conflict, and the notice of a change from the chat agent. Delete
// this file with the other workflow-editor-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Kbd } from "@cogwork/ui/components/kbd";
import { Switch } from "@cogwork/ui/components/switch";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiCheckLine,
  RiCloseCircleFill,
  RiErrorWarningFill,
  RiMoreFill,
  RiRobot2Line,
} from "@remixicon/react";
import type { ReactNode } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { CompareDialog } from "./workflow-editor-prototype-variant-b-compare";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { refusalText } from "./workflow-editor-prototype-variant-b-problems";

function OnSwitch() {
  const { state, actions } = useWorkflowEditor();
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
      <Switch
        size="sm"
        aria-label="On"
        checked={state.on}
        // A Workflow with no save has no revision that a Run can use.
        disabled={state.revision === 0}
        onCheckedChange={(on) => actions.setOn(on)}
      />
      {state.on ? "On" : "Off"}
    </span>
  );
}

function RunFacts() {
  const { state } = useWorkflowEditor();
  return (
    <span className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted-foreground">
      <span className="truncate @max-[46rem]/bar:hidden">
        {state.lastRun === null ? "No Run yet" : `Last run ${state.lastRun}`}
      </span>
      <span className="truncate tabular-nums @max-[34rem]/bar:hidden">
        {state.revision === 0 ? "No revision" : `Revision ${state.revision}`}
      </span>
    </span>
  );
}

function SaveButtons() {
  const { state, actions } = useWorkflowEditor();
  return (
    <>
      <Button size="sm" variant="ghost" disabled={state.text === state.savedText} onClick={actions.discard}>
        Discard
      </Button>
      <Button size="sm" onClick={actions.save}>
        Save
        <Kbd data-icon="inline-end" className="bg-primary-foreground/15 text-primary-foreground">
          ⌘S
        </Kbd>
      </Button>
    </>
  );
}

/** WM-21: the save is refused, because a different session saved a newer revision. */
function ConflictControl() {
  const { actions } = useWorkflowEditor();
  const editor = useDocumentEditor();
  return (
    <>
      <span className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-(--wfb-stops)">
        <RiErrorWarningFill className="size-3.5 shrink-0" />
        <span className="truncate">A newer revision exists</span>
      </span>
      <Button size="sm" variant="outline" onClick={() => editor.actions.setCompareOpen(true)}>
        Compare
      </Button>
      <Button size="sm" variant="outline" onClick={actions.reloadNewest}>
        Reload
      </Button>
      <CompareDialog />
    </>
  );
}

function SaveControl() {
  const { state } = useWorkflowEditor();
  if (state.save.kind === "conflict") return <ConflictControl />;
  if (state.save.kind === "saved") {
    return (
      <span className="flex items-center gap-1 px-1 text-xs text-muted-foreground">
        <RiCheckLine className="size-3.5" />
        Saved
      </span>
    );
  }
  return <SaveButtons />;
}

function MoreMenu() {
  const { state, actions } = useWorkflowEditor();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="icon-sm" variant="ghost" aria-label="More" />}>
        <RiMoreFill />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuItem>Run now</DropdownMenuItem>
          <DropdownMenuItem>Export</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={() => actions.deleteWorkflow(state.workflowId)}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function NoticeStrip({ className, children }: { className: string; children: ReactNode }) {
  return (
    <div className={cn("flex min-h-8 items-center gap-2 border-t px-3 py-1 text-xs", className)}>
      {children}
    </div>
  );
}

/** WM-22: a text that does not decode is refused at the save, with the path and the place. */
function RefusedSaveNotice() {
  const { state } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  if (state.save.kind !== "refused") return null;
  const { line } = state.save.refusal;
  return (
    <NoticeStrip className="bg-destructive/5">
      <RiCloseCircleFill className="size-3.5 shrink-0 text-destructive" />
      <span className="min-w-0 truncate text-destructive">
        <span className="font-medium">Not saved. </span>
        {refusalText(state.save.refusal)}
      </span>
      {line !== null && (
        <Button size="xs" variant="outline" className="ml-auto" onClick={() => actions.goToLine(line)}>
          Line {line}
        </Button>
      )}
    </NoticeStrip>
  );
}

/** WM-70: the chat agent replaced the text. The gutter marks the lines that it changed. */
function AgentChangeNotice() {
  const { state, actions } = useWorkflowEditor();
  if (state.agentChange === null) return null;
  return (
    <NoticeStrip className="bg-primary/5">
      <RiRobot2Line className="size-3.5 shrink-0 text-primary" />
      <span className="min-w-0 truncate font-medium">
        {state.agentChange.previousRevision === 0
          ? "The chat agent created this Workflow"
          : "The chat agent changed this Workflow"}
      </span>
      <span className="ml-auto flex shrink-0 items-center gap-1">
        <Button size="xs" variant="outline" onClick={() => actions.undoAgentChange()}>
          Undo
        </Button>
        <Button size="xs" variant="ghost" onClick={() => actions.acceptAgentChange()}>
          Keep
        </Button>
      </span>
    </NoticeStrip>
  );
}

export function DocumentTopBar() {
  const { meta } = useWorkflowEditor();
  const name = meta.view?.name ?? "";
  return (
    <header className="flex shrink-0 flex-col border-b">
      <div className="@container/bar flex h-11 items-center gap-3 px-3">
        <h1 className="min-w-16 truncate text-sm font-medium">{name === "" ? "Untitled" : name}</h1>
        <OnSwitch />
        <RunFacts />
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <SaveControl />
          <MoreMenu />
        </div>
      </div>
      <AgentChangeNotice />
      <RefusedSaveNotice />
    </header>
  );
}
