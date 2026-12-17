// PROTOTYPE — throwaway. The workspace, branch and changes rows of the thread details card of the
// chat home layout prototype (wayfinder ticket #1535), after `ThreadDetailsPanel.tsx` and
// `ThreadDetailsBlocks.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiArrowDownSLine,
  RiCodeSSlashLine,
  RiFileCodeLine,
  RiFolderLine,
  RiGitBranchLine,
  RiGitPullRequestLine,
  RiGitRepositoryLine,
} from "@remixicon/react";

import type { ThreadDetails } from "./layout-prototype-chat-scripts";
import {
  control,
  HintTooltip,
  iconClass,
  lockedRow,
  rowControl,
  statusText,
} from "./layout-prototype-chrome-details-section";
import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";

// ---------------------------------------------------------------------------------------------
// G2: workspace and version control
// ---------------------------------------------------------------------------------------------

/** `resolveLockedWorkspaceLabel` of t3code: a thread in a worktree shows the worktree. */
export function EnvironmentRow({ thread }: { thread: Thread }) {
  if (thread.worktree) {
    return (
      <div className={lockedRow}>
        <RiGitRepositoryLine aria-hidden className={iconClass} />
        <span className="min-w-0 truncate">{thread.worktree}</span>
      </div>
    );
  }
  return (
    <div className={lockedRow}>
      <RiFolderLine aria-hidden className={iconClass} />
      <span className="min-w-0 truncate">Current checkout</span>
    </div>
  );
}

const editors = ["Cursor", "VS Code", "Zed"];

/** `OpenInPicker` in the panel: the preferred editor, and a menu to choose another. */
export function OpenInRow() {
  return (
    <fieldset
      aria-label="Open in editor"
      className="group/details-split flex w-full min-w-0 items-center rounded-lg hover:bg-foreground/5 has-[[data-popup-open]]:bg-foreground/5"
    >
      <button type="button" className={cn(control, "flex-1 justify-start rounded-e-none")}>
        <RiCodeSSlashLine aria-hidden className={iconClass} />
        <span className="min-w-0 truncate">Open in Cursor</span>
      </button>
      <span
        aria-hidden
        className="h-4 w-px shrink-0 bg-transparent group-hover/details-split:bg-border/65 group-has-[[data-popup-open]]/details-split:bg-border/65"
      />
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                aria-label="Choose editor"
                className={cn(control, "h-auto min-h-8 w-8 justify-center self-stretch rounded-s-none px-0")}
              />
            }
          >
            <RiArrowDownSLine aria-hidden className={iconClass} />
          </TooltipTrigger>
          <TooltipContent side="left">Choose editor</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end" className="min-w-40">
          <DropdownMenuGroup>
            {editors.map((editor) => (
              <DropdownMenuItem key={editor}>
                <RiCodeSSlashLine />
                {editor}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </fieldset>
  );
}

export function BranchRow({ branch }: { branch: string }) {
  return (
    <button type="button" className={rowControl}>
      <RiGitBranchLine aria-hidden className={iconClass} />
      <span className="min-w-0 flex-1 truncate">{branch}</span>
      <RiArrowDownSLine aria-hidden className={iconClass} />
    </button>
  );
}

export function PullRequestRow({ pullRequest }: { pullRequest: NonNullable<ThreadDetails["pullRequest"]> }) {
  return (
    <HintTooltip
      title={pullRequest.title}
      hint={`#${pullRequest.number}`}
      trigger={
        <button type="button" className={rowControl}>
          <RiGitPullRequestLine aria-hidden className={iconClass} />
          <span className="shrink-0 tabular-nums">#{pullRequest.number}</span>
          <span className="min-w-0 flex-1 truncate font-normal text-muted-foreground">
            {pullRequest.title}
          </span>
          <span className={cn(statusText, "text-muted-foreground")}>
            {pullRequest.state === "draft" ? "Draft" : "Open"}
          </span>
        </button>
      }
    />
  );
}

export function ChangesRow({ changes }: { changes: ThreadDetails["changes"] }) {
  const { actions } = usePrototype();
  return (
    <button type="button" className={rowControl} onClick={() => actions.showPanelTab("diff")}>
      <RiFileCodeLine aria-hidden className={iconClass} />
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="shrink-0">Changes</span>
        <span className="min-w-0 truncate font-normal text-muted-foreground">{changes.files} files</span>
        <span className="ml-auto flex shrink-0 items-baseline gap-2 ps-2 font-mono tabular-nums">
          <span className="sr-only">
            {changes.additions} additions, {changes.deletions} deletions
          </span>
          <span
            aria-hidden
            className={cn(changes.additions > 0 ? "text-success-foreground" : "text-muted-foreground")}
          >
            +{changes.additions}
          </span>
          <span
            aria-hidden
            className={cn(changes.deletions > 0 ? "text-destructive" : "text-muted-foreground")}
          >
            -{changes.deletions}
          </span>
        </span>
      </span>
    </button>
  );
}
