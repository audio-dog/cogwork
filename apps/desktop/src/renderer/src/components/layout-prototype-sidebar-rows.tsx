// PROTOTYPE — throwaway. The rows of the thread list of the chat home layout prototype (wayfinder
// ticket #1535): the status, the card on hover, and the row variants. After `SidebarThreadRow.tsx`
// and `SidebarThreadTooltip.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { ContextMenu, ContextMenuTrigger } from "@cogwork/ui/components/context-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiAlarmLine,
  RiArrowLeftRightLine,
  RiCheckboxCircleLine,
  RiCloseCircleLine,
  RiErrorWarningLine,
  RiFileListLine,
  RiFlashlightLine,
  RiGitBranchLine,
  RiLoader2Line,
  RiQuestionLine,
  RiShieldKeyholeLine,
  RiStopCircleLine,
  RiTerminalBoxLine,
  RiTimeLine,
} from "@remixicon/react";
import type { CSSProperties, DragEvent, ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { harnessGlyph, ProjectMonogram, threadDragType } from "./layout-prototype-sidebar";
import { isWorking, type RowVariant, type Zone } from "./layout-prototype-sidebar-views";
import {
  hiddenWhenHot,
  PinToggle,
  RowControls,
  RowControlsRoom,
  ThreadMenu,
} from "./layout-prototype-thread-menu";
import { ProviderGlyphIcon } from "./provider-glyph";

/** `shouldRecedeThreadListRow` of t3code: a row that needs nothing from the person is quiet. */
const recedes = (thread: Thread) =>
  isWorking(thread) || ((thread.activity === "idle" || thread.activity === "approval") && !thread.unread);

const statusClassName = "inline-flex shrink-0 items-center gap-1 text-xs font-medium [&_svg]:size-4!";

/**
 * TH-23: the status takes the place of the time. The words and their order are those of t3code.
 * The colours are the `warning`, `success` and `info` tokens of `@cogwork/ui`.
 */
function RowStatus({ thread, zone }: { thread: Thread; zone: Zone }) {
  if (zone === "snoozed") {
    return (
      <span className="text-info-foreground inline-flex shrink-0 items-center gap-1 text-xs tabular-nums">
        <RiAlarmLine />
        {thread.time}
      </span>
    );
  }
  if (thread.run?.state === "cancelled") {
    return (
      <span className={cn(statusClassName, "text-warning-foreground")}>
        <RiStopCircleLine />
        Stopped
      </span>
    );
  }
  if (thread.run?.notDone) {
    return (
      <span className={cn(statusClassName, "text-warning-foreground")}>
        <RiCloseCircleLine />
        Not done
      </span>
    );
  }
  if (thread.run?.planReady) {
    return (
      <span className={cn(statusClassName, "text-warning-foreground")}>
        <RiFileListLine />
        Plan
      </span>
    );
  }
  if (thread.activity === "working") {
    return (
      <span className={cn(statusClassName, "text-info-foreground")}>
        <RiLoader2Line />
        Working
        <span className="tabular-nums">{thread.time}</span>
      </span>
    );
  }
  if (thread.activity === "waiting") {
    return (
      <span className={cn(statusClassName, "text-muted-foreground")}>
        <RiTimeLine />
        Waiting
        <span className="tabular-nums">{thread.time}</span>
      </span>
    );
  }
  if (thread.activity === "approval") {
    return (
      <span className={cn(statusClassName, "text-warning-foreground")}>
        <RiShieldKeyholeLine />
        Approval
      </span>
    );
  }
  if (thread.activity === "input") {
    return (
      <span className={cn(statusClassName, "text-info-foreground")}>
        <RiQuestionLine />
        Input
      </span>
    );
  }
  if (thread.activity === "failed") {
    return (
      <span className={cn(statusClassName, "text-destructive")}>
        <RiErrorWarningLine />
        Failed
      </span>
    );
  }
  if (thread.unread) {
    return (
      <span className={cn(statusClassName, "text-success-foreground")}>
        <RiCheckboxCircleLine />
        Done
      </span>
    );
  }
  return <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{thread.time}</span>;
}

/** The end of the first line of a row: the status, or the room for the controls when the row is hot. */
function StatusSlot({ thread, zone }: { thread: Thread; zone: Zone }) {
  return (
    <>
      <span className={cn("flex shrink-0 items-center", hiddenWhenHot)}>
        <RowStatus thread={thread} zone={zone} />
      </span>
      <RowControlsRoom zone={zone} />
    </>
  );
}

function useRowState(thread: Thread) {
  const { state, actions } = usePrototype();
  const active = !state.home && state.surface === "chat" && state.threadId === thread.id;
  return { active, receded: !active && recedes(thread), open: () => actions.openThread(thread.id) };
}

/** A name that CSS accepts as an identifier, for `view-transition-name`. */
const motionName = (id: string) => id.replaceAll(/[^A-Za-z0-9_-]/g, "-");
export const motionStyle = (id: string) => ({ "--thread-row-name": motionName(id) }) satisfies CSSProperties;

interface RowProps {
  readonly thread: Thread;
  readonly zone: Zone;
}

/** The list item of a row: its context menu, its name for the list motion, and its drag. */
function ThreadRowItem({
  thread,
  zone,
  className,
  children,
}: RowProps & { className?: string; children: ReactNode }) {
  function startDrag(event: DragEvent<HTMLLIElement>) {
    event.dataTransfer.setData(threadDragType, thread.id);
    event.dataTransfer.effectAllowed = "copy";
  }
  return (
    <ContextMenu>
      <ContextMenuTrigger
        render={
          <SidebarMenuItem
            data-thread-row
            draggable
            onDragStart={startDrag}
            style={motionStyle(`thread-${thread.id}-${zone}`)}
            className={className}
          />
        }
      >
        {children}
      </ContextMenuTrigger>
      <ThreadMenu thread={thread} />
    </ContextMenu>
  );
}

function RowTitle({ thread, receded }: { thread: Thread; receded: boolean }) {
  return (
    <span
      className={cn(
        "min-w-0 flex-1 truncate text-sm",
        receded ? "text-sidebar-foreground/75" : "font-medium text-sidebar-foreground",
      )}
    >
      {thread.title}
    </span>
  );
}

const rowSurface =
  "rounded-md font-normal data-active:bg-background data-active:font-normal data-active:ring-1 data-active:ring-sidebar-border data-active:ring-inset [&_svg]:size-3.5";

const harnessName = { claude: "Claude", codex: "Codex", cursor: "Cursor" } as const;

function CardLine({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {icon}
      <div className="min-w-0 truncate text-foreground/75">{children}</div>
    </div>
  );
}

const terminalLabel = (count: number) =>
  count === 1 ? "1 terminal process running" : `${count} terminal processes running`;

/**
 * The card of t3code that shows beside a row on hover (`SidebarThreadTooltip`): the title, then one
 * line for each fact, in the order of t3code. A line shows only when the thread has that fact.
 * Cogwork has one machine, so the machine line is not here. The Run line is not in t3code: the
 * row of a Run thread does not name its Workflow, so the card does.
 */
function ThreadCard({ thread }: { thread: Thread }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 py-1 [&_svg]:size-3 [&_svg]:shrink-0">
      <div className="min-w-0 truncate text-xs leading-tight font-medium text-foreground">{thread.title}</div>
      <div className="grid gap-1.5 text-xs text-muted-foreground">
        {thread.project && (
          <CardLine icon={<ProjectMonogram project={thread.project} />}>{thread.project}</CardLine>
        )}
        {thread.run && (
          <CardLine icon={<RiFlashlightLine />}>
            {thread.run.workflow} · {thread.run.item}
          </CardLine>
        )}
        <CardLine icon={<RiGitBranchLine />}>{thread.worktree ?? "main"}</CardLine>
        {thread.checkedOutElsewhere && (
          <div className="flex min-w-0 items-start gap-2 text-warning">
            <RiErrorWarningLine className="mt-0.5" />
            <div className="min-w-0 flex-1 wrap-break-word">
              You're currently checked out on another branch.
            </div>
          </div>
        )}
        <CardLine icon={<ProviderGlyphIcon glyph={harnessGlyph[thread.harness]} className="opacity-60" />}>
          {thread.model}
        </CardLine>
        {thread.handedOffFrom && (
          <CardLine icon={<RiArrowLeftRightLine />}>
            Handed off from {harnessName[thread.handedOffFrom]}
          </CardLine>
        )}
        {thread.terminalProcesses !== undefined && (
          <CardLine icon={<RiTerminalBoxLine />}>{terminalLabel(thread.terminalProcesses)}</CardLine>
        )}
        {thread.activity === "failed" && (
          <div className="flex min-w-0 items-center gap-2 text-destructive">
            <RiErrorWarningLine />
            <div className="min-w-0 truncate">Error occurred</div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * The button of a row, with its card. The card is a `Tooltip` and not a `HoverCard`, as in t3code:
 * a tooltip is in the delay group of `TooltipProvider`, so the card and the labels of the buttons
 * share one timer. The trigger is the row button and not the list item, so the card closes when
 * the pointer goes to a control of the row, and the label of that control opens with no delay.
 */
function RowButton({
  thread,
  active,
  onOpen,
  className,
  children,
}: {
  thread: Thread;
  active: boolean;
  onOpen: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={<SidebarMenuButton isActive={active} onClick={onOpen} className={className} />}>
        {children}
      </TooltipTrigger>
      <TooltipContent
        side="right"
        align="start"
        className="block max-w-80 rounded-lg bg-popover px-3 py-2 text-start text-popover-foreground shadow-md ring-1 ring-foreground/10"
      >
        <ThreadCard thread={thread} />
      </TooltipContent>
    </Tooltip>
  );
}

/** The last line of a row: where the thread works, then the Harness. A Run names its Workflow (#1755). */
function WorkLine({ thread }: { thread: Thread }) {
  return (
    <span className="mt-0.5 flex min-h-4 min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
      {thread.run ? <RiFlashlightLine /> : <RiGitBranchLine />}
      <span className="min-w-0 flex-1 truncate">
        {thread.run ? `${thread.run.workflow} · ${thread.run.item}` : (thread.worktree ?? "main")}
      </span>
      <ProviderGlyphIcon glyph={harnessGlyph[thread.harness]} className="opacity-60" />
    </span>
  );
}

/**
 * The card of t3code. Line 1: the Project, then the time or the status. Line 2: the title.
 * Line 3: where the thread works, then the Harness. t3code shows the machine on line 3; Cogwork
 * has one machine, so the line shows the branch.
 */
function CardRow({ thread, zone }: RowProps) {
  const { active, receded, open } = useRowState(thread);
  const pinned = thread.shelf === "pinned";
  return (
    <ThreadRowItem thread={thread} zone={zone} className="py-0.5">
      <RowButton
        thread={thread}
        active={active}
        onOpen={open}
        className={cn(
          rowSurface,
          "h-auto flex-col items-stretch gap-0 px-2.5 py-2",
          receded &&
            thread.activity === "working" &&
            "opacity-70 transition-opacity hover:opacity-100 motion-reduce:transition-none",
        )}
      >
        <span className="flex h-5 min-w-0 items-center gap-1.5">
          {thread.project && <ProjectMonogram project={thread.project} />}
          {pinned && <span className="size-3.5 shrink-0" />}
          <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
            {thread.project ?? "No project"}
          </span>
          <StatusSlot thread={thread} zone={zone} />
        </span>
        <span className="mt-1 flex h-5 min-w-0 items-center">
          <RowTitle thread={thread} receded={receded} />
        </span>
        <WorkLine thread={thread} />
      </RowButton>
      {pinned && (
        <PinToggle thread={thread} className={thread.project ? "top-[13px] left-8" : "top-[13px] left-2.5"} />
      )}
      <RowControls thread={thread} zone={zone} className="top-2.5 right-2.5" />
    </ThreadRowItem>
  );
}

/** The one-line row of t3code below a folder heading: the heading names the Project or the branch. */
function LineRow({ thread, zone }: RowProps) {
  const { active, receded, open } = useRowState(thread);
  return (
    <ThreadRowItem thread={thread} zone={zone}>
      <RowButton
        thread={thread}
        active={active}
        onOpen={open}
        className={cn(rowSurface, "h-9 gap-1.5 px-2.5")}
      >
        <RowTitle thread={thread} receded={receded} />
        <StatusSlot thread={thread} zone={zone} />
      </RowButton>
      <RowControls thread={thread} zone={zone} className="top-2 right-2.5" />
    </ThreadRowItem>
  );
}

/** "Two-line folder rows" of t3code: the title, then the last line of the card. */
function TwoLineRow({ thread, zone }: RowProps) {
  const { active, receded, open } = useRowState(thread);
  return (
    <ThreadRowItem thread={thread} zone={zone}>
      <RowButton
        thread={thread}
        active={active}
        onOpen={open}
        className={cn(rowSurface, "h-auto flex-col items-stretch gap-0 px-2.5 py-2")}
      >
        <span className="flex h-5 min-w-0 items-center gap-1.5">
          <RowTitle thread={thread} receded={receded} />
          <StatusSlot thread={thread} zone={zone} />
        </span>
        <WorkLine thread={thread} />
      </RowButton>
      <RowControls thread={thread} zone={zone} className="top-2 right-2.5" />
    </ThreadRowItem>
  );
}

/** The slim row of t3code for a snoozed or a settled thread: one quiet line. */
function SlimRow({ thread, zone }: RowProps) {
  const { active, open } = useRowState(thread);
  return (
    <ThreadRowItem thread={thread} zone={zone}>
      <RowButton thread={thread} active={active} onOpen={open} className={cn(rowSurface, "gap-1.5 px-2.5")}>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground group-hover/menu-item:text-sidebar-foreground">
          {thread.title}
        </span>
        <StatusSlot thread={thread} zone={zone} />
      </RowButton>
      <RowControls thread={thread} zone={zone} className="top-1.5 right-2.5" />
    </ThreadRowItem>
  );
}

function ThreadRow({ thread, zone, row }: RowProps & { row: RowVariant }) {
  if (row === "line") return <LineRow thread={thread} zone={zone} />;
  if (row === "two-line") return <TwoLineRow thread={thread} zone={zone} />;
  if (row === "slim") return <SlimRow thread={thread} zone={zone} />;
  return <CardRow thread={thread} zone={zone} />;
}

export function Rows({
  threads,
  zone,
  row,
}: {
  threads: ReadonlyArray<Thread>;
  zone: Zone;
  row: RowVariant;
}) {
  return (
    <SidebarMenu className="gap-px">
      {threads.map((thread) => (
        <ThreadRow key={thread.id} thread={thread} zone={zone} row={row} />
      ))}
    </SidebarMenu>
  );
}
