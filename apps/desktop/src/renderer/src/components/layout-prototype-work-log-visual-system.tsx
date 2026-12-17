// PROTOTYPE — throwaway. The visual system of the work log of the chat home layout prototype
// (wayfinder ticket #1535): the shimmer, the icon column, the line, the chevron and the timestamp,
// after `TimelineRowParts.tsx`, `TimelineToolActivityIcon.tsx` and `WorkLog.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowRightSLine, type RiEyeLine } from "@remixicon/react";
import { createContext, type ReactNode, use } from "react";

export type IconComponent = typeof RiEyeLine;

export const focusRing =
  "rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/70";

export const mono = "font-mono text-[0.6875rem] leading-relaxed whitespace-pre-wrap break-words select-text";

// ---------------------------------------------------------------------------------------------
// The visual system of the work log
// ---------------------------------------------------------------------------------------------

/** The rows of an expanded group sit closer together than the rows outside a group. */
export const GroupedRows = createContext(false);

/** The calls of a live group that have no output shimmer. */
export const LiveWorkGroup = createContext(false);

export function useRowClassName() {
  const grouped = use(GroupedRows);
  return cn(
    "group/timeline-row relative w-full min-w-0 rounded-md px-0.5 text-left transition-colors",
    grouped ? "py-0" : "py-0.5",
  );
}

/** `ActivityShimmerOverlay` of t3code: a highlighted copy of the label, under a mask that moves. */
export function ActivityShimmerOverlay({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="live-activity-focus pointer-events-none absolute inset-y-0 select-none">
      <span className="live-activity-focus-counter block">
        <span className="live-activity-focus-aligned block text-foreground **:text-foreground">
          {children}
        </span>
      </span>
    </span>
  );
}

export function ShimmerText({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block max-w-full overflow-hidden align-bottom">
      {children}
      <ActivityShimmerOverlay>{children}</ActivityShimmerOverlay>
    </span>
  );
}

export function WorkIcon({ icon: Icon, className }: { icon: IconComponent; className?: string }) {
  return (
    <span className={cn("flex size-4 items-center justify-center text-muted-foreground", className)}>
      <Icon aria-hidden className="block size-4 shrink-0 opacity-70" />
    </span>
  );
}

/** `WorkLogLine` of t3code: a 6×6 icon column, then a label that truncates. */
export function WorkLogLine({
  icon,
  label,
  trailing,
}: {
  icon: ReactNode;
  label: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <span className="flex min-h-6 min-w-0 items-center gap-1.5 text-sm leading-relaxed select-none">
      <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
        <span className="relative w-6 shrink-0 leading-0">
          <span className="inline-block size-6 overflow-hidden align-[calc(0.5cap_-_0.75rem)]">
            <span className="flex size-full items-center justify-center">{icon}</span>
          </span>
        </span>
        <span className="block min-w-0 flex-1 truncate text-muted-foreground [&_*]:whitespace-nowrap">
          {label}
        </span>
      </span>
      {trailing}
    </span>
  );
}

/** `LiveActivityRow` of t3code: a work log line with the shimmer over its icon and label. */
export function LiveActivity({ icon, label }: { icon: ReactNode; label: ReactNode }) {
  const line = <WorkLogLine icon={icon} label={label} />;
  return (
    <span className="relative block w-fit max-w-full min-w-0 overflow-hidden rounded-md">
      {line}
      <ActivityShimmerOverlay>{line}</ActivityShimmerOverlay>
    </span>
  );
}

export function DisclosureChevron({ group }: { group: "call" | "thought" }) {
  return (
    <span aria-hidden className="flex size-4 shrink-0 items-center justify-center">
      <RiArrowRightSLine
        className={cn(
          "size-3 shrink-0 text-muted-foreground opacity-70 transition-transform duration-200",
          group === "call" && "group-aria-expanded/call:rotate-90",
          group === "thought" && "group-aria-expanded/thought:rotate-90",
        )}
      />
    </span>
  );
}

const timeOf = (at: Date) => at.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dateTimeOf = (at: Date) => at.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });

/** `TimelineRowTimestamp` of t3code: it shows when the pointer is on the row. */
export function RowTimestamp({ createdAt }: { createdAt: Date }) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="pointer-events-none absolute ms-auto me-1 shrink-0 rounded-md text-xs whitespace-nowrap text-muted-foreground tabular-nums opacity-0 group-focus-within/timeline-row:pointer-events-auto group-focus-within/timeline-row:static group-focus-within/timeline-row:opacity-100 group-hover/timeline-row:pointer-events-auto group-hover/timeline-row:static group-hover/timeline-row:opacity-100" />
        }
      >
        {timeOf(createdAt)}
      </TooltipTrigger>
      <TooltipContent>{dateTimeOf(createdAt)}</TooltipContent>
    </Tooltip>
  );
}
