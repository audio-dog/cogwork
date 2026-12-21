// PROTOTYPE — throwaway. The header of variant A of the Workflow editor (wayfinder ticket #1536):
// the name, the on / off switch, the last Run, and the save control with the revision, the
// refusal and the conflict of WM-21. Delete this file with the other workflow-editor-prototype
// files.

import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { Switch } from "@cogwork/ui/components/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiDeleteBinLine, RiDownloadLine, RiMoreFill, RiPlayLine } from "@remixicon/react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { Refusal } from "./workflow-editor-prototype-document-read";
import { markedClassName } from "./workflow-editor-prototype-variant-a-diagnostic";
import { warningTextClassName } from "./workflow-editor-prototype-variant-a-mention-menu";
import { useMarkTarget, useSettingWrites } from "./workflow-editor-prototype-variant-a-ui";

/** The name is text that a person edits in place: it has no border until the pointer is on it. */
function NameField() {
  const { meta } = useWorkflowEditor();
  const writes = useSettingWrites();
  const mark = useMarkTarget(["name"]);
  if (meta.view === null) return <h1 className="text-lg font-semibold">Untitled</h1>;
  return (
    <Input
      {...mark}
      variant="ghost"
      aria-label="Name of the Workflow"
      placeholder="Name"
      className={cn(
        "-ml-1.5 field-sizing-content h-8 w-auto max-w-[50%] min-w-16 rounded-md px-1.5 text-lg font-semibold md:text-lg",
        markedClassName,
      )}
      value={meta.view.name}
      onChange={(event) => writes.set(["name"], event.currentTarget.value)}
    />
  );
}

/** A Workflow with no save has no revision that a Run can use, so it cannot go on. */
function OnSwitch() {
  const { state, actions } = useWorkflowEditor();
  if (state.revision === 0) {
    return (
      <Tooltip>
        <TooltipTrigger render={<span className="flex items-center gap-1.5 text-xs text-muted-foreground" />}>
          <Switch size="sm" aria-label="On" checked={false} disabled />
          Off
        </TooltipTrigger>
        <TooltipContent side="top">Save the Workflow first.</TooltipContent>
      </Tooltip>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
      <Switch size="sm" aria-label="On" checked={state.on} onCheckedChange={(on) => actions.setOn(on)} />
      {state.on ? "On" : "Off"}
    </span>
  );
}

function LastRun() {
  const { state } = useWorkflowEditor();
  return (
    <span className="truncate text-xs text-muted-foreground">
      {state.lastRun === null ? "No Run yet" : `Last run ${state.lastRun}`}
    </span>
  );
}

function Revision() {
  const { state } = useWorkflowEditor();
  if (state.revision === 0) return null;
  return <span className="text-xs text-muted-foreground/70 tabular-nums">Revision {state.revision}</span>;
}

/** WM-21: a save sends the whole text with the revision that the draft started from. */
function SaveControl() {
  const { state, actions } = useWorkflowEditor();
  if (state.save.kind === "conflict") {
    return (
      <>
        <span className={cn("text-xs font-medium", warningTextClassName)}>A newer revision exists</span>
        <Button size="sm" variant="outline" onClick={actions.reloadNewest}>
          Reload
        </Button>
      </>
    );
  }
  if (state.save.kind === "saved") {
    return (
      <>
        <Revision />
        <span className="px-1 text-xs text-muted-foreground">Saved</span>
      </>
    );
  }
  return (
    <>
      <Revision />
      {state.text !== state.savedText && (
        <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={actions.discard}>
          Discard
        </Button>
      )}
      <Button size="sm" onClick={actions.save}>
        Save
      </Button>
    </>
  );
}

function WorkflowMenu() {
  const { state, actions } = useWorkflowEditor();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="More actions"
            className="text-muted-foreground"
          />
        }
      >
        <RiMoreFill />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-40">
        <DropdownMenuGroup>
          <DropdownMenuItem>
            <RiPlayLine />
            Run now
          </DropdownMenuItem>
          <DropdownMenuItem>
            <RiDownloadLine />
            Export
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem variant="destructive" onClick={() => actions.deleteWorkflow(state.workflowId)}>
            <RiDeleteBinLine />
            Delete
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const refusalText = (refusal: Refusal) =>
  refusal.line === null ? refusal.message : `Line ${refusal.line}: ${refusal.message}`;

/**
 * The reason below the save control. After a save that the daemon refused it is red. Before a
 * save it is quiet: the text does not decode yet, and the save will refuse it.
 */
function SaveRefusal() {
  const { state, meta } = useWorkflowEditor();
  if (state.save.kind === "refused") {
    return (
      <p role="alert" className="text-right text-xs text-destructive">
        The save refused this text. {refusalText(state.save.refusal)}
      </p>
    );
  }
  if (meta.reading.kind === "decoded" || state.save.kind === "conflict") return null;
  return (
    <p className="text-right text-xs text-muted-foreground">
      A save refuses this text. {refusalText(meta.reading.refusal)}
    </p>
  );
}

export function EditorHeader() {
  return (
    <header className="flex flex-col gap-1">
      <div className="flex min-h-8 items-center gap-3">
        <NameField />
        <OnSwitch />
        <LastRun />
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <SaveControl />
          <WorkflowMenu />
        </div>
      </div>
      <SaveRefusal />
    </header>
  );
}
