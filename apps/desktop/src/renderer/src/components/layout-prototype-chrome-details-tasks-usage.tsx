// PROTOTYPE — throwaway. The agent tasks, usage limits and context window of the thread details card
// of the chat home layout prototype (wayfinder ticket #1535), after `ThreadDetailsTasks.tsx` and
// `ThreadDetailsUsage.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiArrowDownSLine,
  RiCheckboxBlankCircleLine,
  RiCheckLine,
  RiRecordCircleLine,
} from "@remixicon/react";
import { useId } from "react";

import type { ThreadDetails } from "./layout-prototype-chat-scripts";
import type { AgentTaskStatus } from "./layout-prototype-chat-tools";
import { DetailsBlock } from "./layout-prototype-chrome-details-section";
import type { agentTasks } from "./layout-prototype-pending";

// ---------------------------------------------------------------------------------------------
// G2: agent tasks, usage limits, context window
// ---------------------------------------------------------------------------------------------

type AgentTask = ReturnType<typeof agentTasks>[number];

const taskStatusLabels: Readonly<Record<AgentTaskStatus, string>> = {
  pending: "Pending",
  running: "Running",
  completed: "Completed",
};

function TaskIcon({ status }: { status: AgentTaskStatus }) {
  if (status === "completed") return <RiCheckLine />;
  if (status === "running") return <RiRecordCircleLine />;
  return <RiCheckboxBlankCircleLine />;
}

function TaskItem({ task }: { task: AgentTask }) {
  return (
    <li className="flex min-w-0 items-start gap-2 px-2.5 py-1">
      <span
        aria-hidden
        className={cn(
          "flex h-4 shrink-0 items-center [&>svg]:size-3.5",
          task.status === "completed" && "text-success",
          task.status === "running" && "text-primary",
          task.status === "pending" && "text-muted-foreground/40",
        )}
      >
        <TaskIcon status={task.status} />
      </span>
      <span
        className={cn(
          "min-w-0 flex-1 wrap-anywhere",
          task.status === "completed" && "text-muted-foreground/60",
          task.status === "running" && "text-foreground/90",
          task.status === "pending" && "text-muted-foreground",
        )}
      >
        <span className="sr-only">{taskStatusLabels[task.status]}: </span>
        {task.title}
      </span>
    </li>
  );
}

/** `ThreadDetailsTasks` of t3code: closed, only the current step shows. */
export function TasksSection({ tasks, className }: { tasks: ReadonlyArray<AgentTask>; className?: string }) {
  const done = tasks.filter((task) => task.status === "completed").length;
  const current =
    tasks.find((task) => task.status === "running") ?? tasks.find((task) => task.status === "pending");
  const headingId = useId();
  return (
    <Collapsible
      render={
        <section aria-labelledby={headingId} className={cn("group/tasks px-2 pt-2 pb-2.5", className)} />
      }
    >
      <div className="mb-1 flex min-h-8 min-w-0 items-center justify-between gap-2 px-2.5">
        <h3
          id={headingId}
          className="min-w-0 truncate text-[0.6875rem] font-medium text-muted-foreground select-none"
        >
          Tasks
        </h3>
        <CollapsibleTrigger
          render={
            <Button size="xs" variant="ghost" className="group/expand h-5 gap-1 px-1 text-muted-foreground" />
          }
        >
          <span className="sr-only group-data-[panel-open]/expand:hidden">
            Expand tasks, {done} of {tasks.length} completed
          </span>
          <span className="sr-only hidden group-data-[panel-open]/expand:inline">
            Collapse tasks, {done} of {tasks.length} completed
          </span>
          <span
            aria-hidden
            className={cn(
              "text-[0.6875rem] font-medium tabular-nums",
              done === tasks.length ? "text-success-foreground" : "text-muted-foreground",
            )}
          >
            {done}/{tasks.length}
          </span>
          <RiArrowDownSLine
            aria-hidden
            data-icon="inline-end"
            className="-rotate-90 transition-transform group-data-[panel-open]/expand:rotate-0"
          />
        </CollapsibleTrigger>
      </div>
      <ul className="flex max-h-48 flex-col overflow-y-auto text-xs group-has-[[data-panel-open]]/tasks:hidden">
        {current ? (
          <TaskItem task={current} />
        ) : (
          <li className="px-2.5 py-1 text-muted-foreground/60">All done</li>
        )}
      </ul>
      <CollapsibleContent>
        <ul className="flex max-h-48 flex-col overflow-y-auto text-xs">
          {tasks.map((task, index) => (
            <TaskItem key={`${index}-${task.title}`} task={task} />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** The bar of a usage row, from 0 to 100. */
function UsageBar({ fill, fillClassName }: { fill: number; fillClassName: string }) {
  return (
    <span className="relative h-[3px] rounded-full bg-muted-foreground/30">
      {fill > 0 && (
        <span
          className={cn("absolute inset-y-0 left-0 rounded-full", fillClassName)}
          style={{ width: `max(${fill}%, 6px)` }}
        />
      )}
    </span>
  );
}

const usageRow =
  "col-span-3 grid h-6 cursor-default grid-cols-subgrid items-center rounded-lg px-2.5 outline-none hover:bg-foreground/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset data-popup-open:bg-foreground/5";

/**
 * The prototype has no clock and no usage window, so the pace comes from the use alone. t3code
 * compares the use with the part of the window that is gone.
 */
function paceOf(usedPercent: number) {
  if (usedPercent > 60) return "Ahead of pace";
  if (usedPercent >= 30) return "On pace";
  return "Under pace";
}

function UsageLimitRow({ limit }: { limit: ThreadDetails["usageLimits"][number] }) {
  const left = Math.max(0, 100 - limit.usedPercent);
  const details = [paceOf(limit.usedPercent), `Resets ${limit.resets}`];
  return (
    <Tooltip>
      <TooltipTrigger
        render={<button type="button" aria-label={`${limit.label}: ${left}% left`} className={usageRow} />}
      >
        <span className="max-w-28 truncate text-muted-foreground">{limit.label}</span>
        <UsageBar
          fill={left}
          fillClassName={cn(
            left <= 10 && "bg-destructive",
            left > 10 && left <= 20 && "bg-warning",
            left > 20 && "bg-foreground/80",
          )}
        />
        <span
          className={cn(
            "text-end font-medium whitespace-nowrap tabular-nums",
            left <= 10 && "text-destructive",
            left > 10 && left <= 20 && "text-warning-foreground",
            left > 20 && "text-foreground/80",
          )}
        >
          {left}%
        </span>
      </TooltipTrigger>
      <TooltipContent side="left" sideOffset={16}>
        <span className="flex flex-col gap-0.5">
          <span>
            {limit.label}: {left}% left
          </span>
          {details.map((detail) => (
            <span key={detail} className="text-muted-foreground">
              {detail}
            </span>
          ))}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}

export function UsageBlock({
  limits,
  className,
}: {
  limits: ThreadDetails["usageLimits"];
  className?: string;
}) {
  return (
    <DetailsBlock label="Usage limits" className={className}>
      <div className="grid grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-3 text-xs">
        {limits.map((limit) => (
          <UsageLimitRow key={limit.label} limit={limit} />
        ))}
      </div>
    </DetailsBlock>
  );
}

const formatTokens = (tokens: number) => (tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : `${tokens}`);

export function ContextBlock({
  usage,
  className,
}: {
  usage: ThreadDetails["contextWindow"];
  className?: string;
}) {
  const used = Math.round(Math.max(0, Math.min(100, (usage.usedTokens / usage.maxTokens) * 100)));
  return (
    <DetailsBlock label="Context window" className={className}>
      <div className="grid grid-cols-[auto_minmax(3rem,1fr)_auto] gap-x-3 text-xs">
        <Tooltip>
          <TooltipTrigger
            render={<button type="button" aria-label={`Context: ${used}% used`} className={usageRow} />}
          >
            <span className="max-w-28 truncate text-muted-foreground">Context</span>
            <UsageBar
              fill={used}
              fillClassName={cn(
                used >= 90 && "bg-destructive",
                used >= 80 && used < 90 && "bg-warning",
                used < 80 && "bg-muted-foreground",
              )}
            />
            <span
              className={cn(
                "text-end font-medium whitespace-nowrap tabular-nums",
                used >= 90 && "text-destructive",
                used >= 80 && used < 90 && "text-warning-foreground",
                used < 80 && "text-foreground/80",
              )}
            >
              {formatTokens(usage.usedTokens)} / {formatTokens(usage.maxTokens)}
            </span>
          </TooltipTrigger>
          <TooltipContent side="left" sideOffset={16}>
            <span className="flex flex-col gap-0.5">
              <span>Context: {used}% used</span>
              <span className="text-muted-foreground">
                {usage.usedTokens.toLocaleString()} of {usage.maxTokens.toLocaleString()} tokens
              </span>
            </span>
          </TooltipContent>
        </Tooltip>
      </div>
    </DetailsBlock>
  );
}
