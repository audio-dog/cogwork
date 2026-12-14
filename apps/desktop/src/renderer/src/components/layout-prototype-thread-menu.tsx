// PROTOTYPE — throwaway. The controls of a thread row in the chat home layout prototype (wayfinder
// ticket #1535): the buttons that show on hover, the pin, and the context menu. The controls, their
// order and their words are those of t3code (`SidebarThreadRow.tsx`, `threadActionMenu.logic.ts`).
// The items of t3code that the chat spec does not have are not here: pop-out, thread groups, guest
// share, move to a Project, continue on a different machine.
// Delete this file with the other layout-prototype files.

import { Button, buttonVariants } from "@cogwork/ui/components/button";
import {
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@cogwork/ui/components/context-menu";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiAlarmLine,
  RiArchiveLine,
  RiArrowGoBackLine,
  RiChat3Line,
  RiChatNewLine,
  RiCheckboxCircleLine,
  RiCheckLine,
  RiDeleteBinLine,
  RiFileCopyLine,
  RiFolder3Line,
  RiFolderAddLine,
  RiFolderLine,
  RiGitBranchLine,
  RiHashtag,
  RiMailUnreadLine,
  RiPencilLine,
  RiPushpinLine,
  RiRefreshLine,
  type RemixiconComponentType,
  RiSettings3Line,
  RiTimeLine,
  RiUnpinLine,
} from "@remixicon/react";

import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { isWorking, type Zone } from "./layout-prototype-sidebar-views";
import { snoozePresets, type ThreadAction } from "./layout-prototype-thread-actions";

type RowControl =
  | { readonly kind: "snooze" }
  | {
      readonly kind: "act";
      readonly label: string;
      readonly text: string;
      readonly icon: RemixiconComponentType;
      readonly action: ThreadAction;
    };

const openControls: ReadonlyArray<RowControl> = [
  { kind: "snooze" },
  { kind: "act", label: "Settle thread", text: "Settle", icon: RiCheckLine, action: { kind: "settle" } },
];

/** The controls of a row on hover. An open thread: Snooze and Settle. A thread in a shelf: the way back. */
const rowControls: Record<Zone, ReadonlyArray<RowControl>> = {
  list: openControls,
  working: openControls,
  snoozed: [
    { kind: "act", label: "Wake thread now", text: "Wake", icon: RiAlarmLine, action: { kind: "wake" } },
  ],
  settled: [
    {
      kind: "act",
      label: "Un-settle thread",
      text: "Un-settle",
      icon: RiArrowGoBackLine,
      action: { kind: "unsettle" },
    },
  ],
};

/**
 * The row is "hot" when the pointer is on it, when the keyboard focus is in it, or when its Snooze
 * menu is open. t3code uses `:focus-visible` and not `:focus-within`: a click leaves the focus on
 * a control, and the controls must not stay after the pointer goes.
 */
const shownWhenHot =
  "hidden group-hover/menu-item:flex group-has-focus-visible/menu-item:flex group-has-[[data-popup-open]]/menu-item:flex";
export const hiddenWhenHot =
  "group-hover/menu-item:hidden group-has-focus-visible/menu-item:hidden group-has-[[data-popup-open]]/menu-item:hidden";

const controlSize = "h-5 gap-1 px-1.5 text-muted-foreground";

function SnoozeControl({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger
          render={
            <DropdownMenuTrigger
              render={<Button aria-label="Snooze thread" size="xs" variant="ghost" className={controlSize} />}
            />
          }
        >
          <RiTimeLine />
        </TooltipTrigger>
        <TooltipContent side="top">Snooze thread</TooltipContent>
      </Tooltip>
      <DropdownMenuContent side="bottom" align="end" className="min-w-52">
        <DropdownMenuGroup>
          {snoozePresets.map((preset) => (
            <DropdownMenuItem
              key={preset.label}
              onClick={() => actions.actOnThread(thread.id, { kind: "snooze", wakesIn: preset.wakesIn })}
            >
              {preset.label}
              <DropdownMenuShortcut className="tracking-normal">{preset.when}</DropdownMenuShortcut>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuItem>Custom…</DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function RowControlButton({ thread, control }: { thread: Thread; control: RowControl }) {
  const { actions } = usePrototype();
  if (control.kind === "snooze") return <SnoozeControl thread={thread} />;
  return (
    <Button
      aria-label={control.label}
      size="xs"
      variant="ghost"
      className={controlSize}
      onClick={() => actions.actOnThread(thread.id, control.action)}
    >
      <control.icon data-icon="inline-start" />
      {control.text}
    </Button>
  );
}

const controlKey = (control: RowControl) => (control.kind === "snooze" ? "snooze" : control.label);

/**
 * TH-15, TH-16: the buttons of a row. They are a sibling of the row button, as `SidebarMenuAction`
 * of shadcn, because a button cannot contain a button. `RowControlsRoom` keeps their place in the row.
 */
export function RowControls({ thread, zone, className }: { thread: Thread; zone: Zone; className: string }) {
  return (
    <div className={cn("absolute h-5 items-stretch", shownWhenHot, className)}>
      {rowControls[zone].map((control) => (
        <RowControlButton key={controlKey(control)} thread={thread} control={control} />
      ))}
    </div>
  );
}

function RowControlRoom({ control }: { control: RowControl }) {
  if (control.kind === "snooze") return <RiTimeLine />;
  return (
    <>
      <control.icon />
      {control.text}
    </>
  );
}

/**
 * The room for `RowControls` in the line of the row: the same content with the same classes, not
 * visible. The status goes when the row is hot, and this takes its place, so the text at its left
 * gets shorter by the correct amount with no measurement.
 */
export function RowControlsRoom({ zone }: { zone: Zone }) {
  return (
    <span aria-hidden className={cn("invisible h-5 shrink-0 items-stretch", shownWhenHot)}>
      {rowControls[zone].map((control) => (
        <span
          key={controlKey(control)}
          className={cn(buttonVariants({ variant: "ghost", size: "xs" }), controlSize)}
        >
          <RowControlRoom control={control} />
        </span>
      ))}
    </span>
  );
}

/** TH-10: the pin of a pinned thread. On hover it shows that a click removes the pin. */
export function PinToggle({ thread, className }: { thread: Thread; className: string }) {
  const { actions } = usePrototype();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            aria-label="Unpin thread"
            size="icon-xs"
            variant="ghost"
            className={cn(
              "group/unpin absolute size-3.5 rounded-sm text-muted-foreground/65 hover:bg-transparent",
              className,
            )}
            onClick={() => actions.actOnThread(thread.id, { kind: "unpin" })}
          />
        }
      >
        <RiPushpinLine className="group-hover/unpin:hidden" />
        <RiUnpinLine className="hidden group-hover/unpin:block" />
      </TooltipTrigger>
      <TooltipContent side="top">Unpin thread</TooltipContent>
    </Tooltip>
  );
}

function PinMenuItem({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (thread.shelf === "pinned") {
    return (
      <ContextMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "unpin" })}>
        <RiUnpinLine />
        Unpin thread
      </ContextMenuItem>
    );
  }
  return (
    <ContextMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "pin" })}>
      <RiPushpinLine />
      Pin thread
    </ContextMenuItem>
  );
}

function SettleMenuItem({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (thread.shelf === "settled") {
    return (
      <ContextMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "unsettle" })}>
        <RiCheckboxCircleLine />
        Un-settle thread
      </ContextMenuItem>
    );
  }
  return (
    <ContextMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "settle" })}>
      <RiCheckboxCircleLine />
      Settle thread
    </ContextMenuItem>
  );
}

function SnoozeMenuItem({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  if (thread.shelf === "snoozed") {
    return (
      <ContextMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "wake" })}>
        <RiTimeLine />
        Wake thread
      </ContextMenuItem>
    );
  }
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <RiTimeLine />
        Snooze
      </ContextMenuSubTrigger>
      <ContextMenuSubContent className="min-w-52">
        <ContextMenuGroup>
          {snoozePresets.map((preset) => (
            <ContextMenuItem
              key={preset.label}
              onClick={() => actions.actOnThread(thread.id, { kind: "snooze", wakesIn: preset.wakesIn })}
            >
              {preset.label}
              <ContextMenuShortcut className="tracking-normal">{preset.when}</ContextMenuShortcut>
            </ContextMenuItem>
          ))}
        </ContextMenuGroup>
        <ContextMenuSeparator />
        <ContextMenuGroup>
          <ContextMenuItem>Custom…</ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}

/** TH-39: the item puts the Project of the thread in the scope, or it removes the scope. */
function ProjectScopeMenuItem({ project }: { project: string }) {
  const { state, actions } = usePrototype();
  if (state.projectScope.includes(project)) {
    return (
      <ContextMenuItem onClick={() => actions.setProjectScope([])}>
        <RiFolder3Line />
        Show all projects
      </ContextMenuItem>
    );
  }
  return (
    <ContextMenuItem onClick={() => actions.setProjectScope([project])}>
      <RiFolder3Line />
      Filter by {project}
    </ContextMenuItem>
  );
}

function CopyMenu({ thread }: { thread: Thread }) {
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger>
        <RiFileCopyLine />
        Copy
      </ContextMenuSubTrigger>
      <ContextMenuSubContent>
        <ContextMenuGroup>
          <ContextMenuItem>
            <RiFolderLine />
            Path
          </ContextMenuItem>
          {thread.worktree && (
            <ContextMenuItem>
              <RiGitBranchLine />
              Branch
            </ContextMenuItem>
          )}
          <ContextMenuItem>
            <RiChat3Line />
            Thread
          </ContextMenuItem>
          <ContextMenuItem>
            <RiHashtag />
            Thread ID
          </ContextMenuItem>
        </ContextMenuGroup>
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}

/** The context menu of a thread row. The items that change the list work; the others do nothing. */
export function ThreadMenu({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  const working = isWorking(thread);
  return (
    <ContextMenuContent className="min-w-56">
      <ContextMenuGroup>
        {thread.worktree && (
          <ContextMenuItem onClick={actions.startNewThread}>
            <RiChatNewLine />
            New thread on {thread.worktree}
          </ContextMenuItem>
        )}
        <PinMenuItem thread={thread} />
        <SettleMenuItem thread={thread} />
        <SnoozeMenuItem thread={thread} />
      </ContextMenuGroup>
      <ContextMenuSeparator />
      <ContextMenuGroup>
        <ContextMenuItem>
          <RiPencilLine />
          Rename thread
        </ContextMenuItem>
        <ContextMenuItem>
          <RiRefreshLine />
          Regenerate title
        </ContextMenuItem>
        {!working && !thread.unread && (
          <ContextMenuItem onClick={() => actions.actOnThread(thread.id, { kind: "markUnread" })}>
            <RiMailUnreadLine />
            Mark unread
          </ContextMenuItem>
        )}
        {thread.project && <ProjectScopeMenuItem project={thread.project} />}
        {!thread.project && (
          <ContextMenuItem disabled={working}>
            <RiFolderAddLine />
            Turn into project
          </ContextMenuItem>
        )}
      </ContextMenuGroup>
      <ContextMenuSeparator />
      <ContextMenuGroup>
        <CopyMenu thread={thread} />
        {thread.project && (
          <ContextMenuItem>
            <RiSettings3Line />
            Project settings
          </ContextMenuItem>
        )}
      </ContextMenuGroup>
      <ContextMenuSeparator />
      <ContextMenuGroup>
        <ContextMenuItem
          disabled={working}
          onClick={() => actions.actOnThread(thread.id, { kind: "archive" })}
        >
          <RiArchiveLine />
          Archive thread
        </ContextMenuItem>
        <ContextMenuItem
          variant="destructive"
          onClick={() => actions.actOnThread(thread.id, { kind: "delete" })}
        >
          <RiDeleteBinLine />
          Delete
        </ContextMenuItem>
      </ContextMenuGroup>
    </ContextMenuContent>
  );
}
