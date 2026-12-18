// PROTOTYPE — throwaway. The rows that the variants of the prototype "a Park and a shared problem in
// 'Needs you'" share (WR-Q13 of wayfinder ticket #1767): a row of a thread with one line of detail,
// the controls of a Park, and a row that stands for more than one thing. Each variant decides the
// structure of its list. Delete this file with the other layout-prototype files.

import { SidebarMenuAction, SidebarMenuButton, SidebarMenuItem } from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiAlertLine, RiCheckLine, RiRestartLine, RiStackLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { isPark } from "./layout-prototype-runs-data";
import { RunStatusLabel } from "./layout-prototype-runs-strip";
import { ProjectMonogram } from "./layout-prototype-sidebar";

const rowClassName =
  "h-auto flex-col items-stretch gap-0.5 rounded-md py-1.5 group-has-data-[sidebar=menu-action]/menu-item:pr-2 data-active:bg-background data-active:ring-1 data-active:ring-sidebar-border data-active:ring-inset";

export const runLabel = (thread: Thread) =>
  thread.run ? `${thread.run.workflow} · ${thread.run.item}` : "Chat";

const timeUnits = [
  { suffix: "h", minutes: 60 },
  { suffix: "d", minutes: 1440 },
] as const;

/** The mock data has the time as text ("9m", "1h"). A time with no number is the most recent. */
const minutesOf = (time: string) =>
  (Number.parseInt(time, 10) || 0) * (timeUnits.find((unit) => time.endsWith(unit.suffix))?.minutes ?? 1);

/** WR-Q7: the most recent activity first. */
export const byRecentActivity = (threads: ReadonlyArray<Thread>) =>
  threads.toSorted((a, b) => minutesOf(a.time) - minutesOf(b.time));

/** A thread: the title and the status, then one line of detail and the time. `children`: its controls. */
export function EntryRow({
  thread,
  detail,
  children,
}: {
  thread: Thread;
  detail: string;
  children?: ReactNode;
}) {
  const { state, actions } = usePrototype();
  const active = !state.home && state.surface === "chat" && state.threadId === thread.id;
  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        isActive={active}
        onClick={() => actions.openThread(thread.id)}
        className={rowClassName}
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className={cn("min-w-0 flex-1 truncate text-sm", thread.unread && "font-medium")}>
            {thread.title}
          </span>
          <RunStatusLabel thread={thread} />
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {thread.project && <ProjectMonogram project={thread.project} />}
          <span className="min-w-0 flex-1 truncate">{detail}</span>
          <span className="shrink-0 tabular-nums">{thread.time}</span>
        </span>
      </SidebarMenuButton>
      {children}
    </SidebarMenuItem>
  );
}

/** LP-68: the controls take the place of the time, on the second line of the row. */
const controlClassName = "top-auto! bottom-1.5 bg-sidebar-accent text-muted-foreground";

/** WM-46, WR-Q6: a Park has "Try again", and Settle of its thread is the dismiss. LP-74: siblings of the row. */
export function ParkControls({ thread }: { thread: Thread }) {
  const { actions } = usePrototype();
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <SidebarMenuAction
              showOnHover
              aria-label={`Try again: ${thread.title}`}
              className={cn(controlClassName, "end-7")}
              onClick={() => actions.actOnThread(thread.id, { kind: "retry" })}
            />
          }
        >
          <RiRestartLine />
        </TooltipTrigger>
        <TooltipContent side="bottom">Try again</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <SidebarMenuAction
              showOnHover
              aria-label={`Settle: ${thread.title}`}
              className={controlClassName}
              onClick={() => actions.actOnThread(thread.id, { kind: "settle" })}
            />
          }
        >
          <RiCheckLine />
        </TooltipTrigger>
        <TooltipContent side="bottom">Settle</TooltipContent>
      </Tooltip>
    </>
  );
}

/** A Park: the row of its thread, with its controls. */
export function ParkRow({ thread, detail }: { thread: Thread; detail: string }) {
  return (
    <EntryRow thread={thread} detail={detail}>
      <ParkControls thread={thread} />
    </EntryRow>
  );
}

/** A row of "Needs you": a Park with its cause and its controls, or a thread that asks. */
export function NeedsYouEntry({ thread }: { thread: Thread }) {
  if (isPark(thread)) {
    return <ParkRow thread={thread} detail={`${thread.run?.parkCause} · ${runLabel(thread)}`} />;
  }
  return <EntryRow thread={thread} detail={runLabel(thread)} />;
}

/**
 * One row that stands for more than one thing: a shared problem with the Work items that wait for it,
 * or the Parks with the same cause. `mark` is its icon, and `children` is the second line.
 */
export function SummaryRow({
  mark,
  title,
  count,
  active,
  onClick,
  children,
}: {
  mark: ReactNode;
  title: string;
  count: string;
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton isActive={active} onClick={onClick} className={rowClassName}>
        <span className="flex min-w-0 items-center gap-2 [&_svg]:size-3.5 [&_svg]:shrink-0">
          {mark}
          <span className="min-w-0 flex-1 truncate text-sm font-medium">{title}</span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{count}</span>
        </span>
        <span className="min-w-0 truncate text-xs text-muted-foreground">{children}</span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
}

export function ProblemMark() {
  return <RiAlertLine className="text-warning-foreground" />;
}

export function CauseMark() {
  return <RiStackLine className="text-muted-foreground" />;
}
