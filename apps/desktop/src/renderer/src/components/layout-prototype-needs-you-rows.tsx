// PROTOTYPE — throwaway. The rows that the variants of the prototype "a Park and a shared problem in
// 'Needs you'" share (WR-Q13 of wayfinder ticket #1767): the row of a Park with its controls, and a
// row that stands for more than one thing. Each variant decides the structure of its list. Delete
// this file with the other layout-prototype files.

import { SidebarMenuAction, SidebarMenuButton, SidebarMenuItem } from "@cogwork/ui/components/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiCheckLine, RiRestartLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { usePrototype } from "./layout-prototype-context";
import type { Thread } from "./layout-prototype-data";
import { useNeedsYou } from "./layout-prototype-needs-you-state";
import { isPark } from "./layout-prototype-runs-data";
import { runLabel, RunRow, runRowClassName } from "./layout-prototype-runs-list";

const timeUnits = [
  { suffix: "h", minutes: 60 },
  { suffix: "d", minutes: 1440 },
] as const;

// The mock data has the time as text ("9m", "1h"). A time with no number is the most recent.
const minutesOf = (time: string) =>
  (Number.parseInt(time, 10) || 0) * (timeUnits.find((unit) => time.endsWith(unit.suffix))?.minutes ?? 1);

export const byRecentActivity = (threads: ReadonlyArray<Thread>) =>
  threads.toSorted((a, b) => minutesOf(a.time) - minutesOf(b.time));

/** WM-46, WR-Q6: a Park has "Try again", and Settle of its thread is the dismiss. */
function ParkControls({ thread }: { thread: Thread }) {
  const prototype = usePrototype();
  const { actions } = useNeedsYou();
  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <SidebarMenuAction
              showOnHover
              aria-label={`Try again: ${thread.title}`}
              className="end-7 top-auto! bottom-1.5"
              onClick={() => actions.tryAgain([thread.id])}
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
              className="top-auto! bottom-1.5"
              onClick={() => prototype.actions.actOnThread(thread.id, { kind: "settle" })}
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

export function ParkRow({ thread, detail }: { thread: Thread; detail: string }) {
  return (
    <RunRow thread={thread} activeOn="chat" detail={detail}>
      <ParkControls thread={thread} />
    </RunRow>
  );
}

export function NeedsYouEntry({ thread }: { thread: Thread }) {
  if (isPark(thread)) {
    return <ParkRow thread={thread} detail={`${thread.run?.parkCause} · ${runLabel(thread)}`} />;
  }
  return <RunRow thread={thread} activeOn="chat" />;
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
      <SidebarMenuButton isActive={active} onClick={onClick} className={runRowClassName}>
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
