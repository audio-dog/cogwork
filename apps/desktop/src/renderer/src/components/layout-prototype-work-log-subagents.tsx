// PROTOTYPE — throwaway. The subagents of the work log of the chat home layout prototype (wayfinder
// ticket #1535), after `SubagentTimelineLink.tsx`, `SubagentTooltipContent.tsx`, `AgentElapsed.tsx`
// and `summarizeSubagentStatuses` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiRobot2Line, RiStopFill, RiTerminalBoxLine } from "@remixicon/react";
import type { ReactNode } from "react";

import { plural } from "../features/format";
import { useNow } from "../features/use-now";
import { useToolCallVisibility } from "../store/layout-prototype-work-log";
import { useChatSession } from "./layout-prototype-chat-context";
import type { SubagentSpec, SubagentStatus, ToolCall } from "./layout-prototype-chat-tools";
import { focusRing } from "./layout-prototype-work-log-visual-system";

// ---------------------------------------------------------------------------------------------
// A15: subagents
// ---------------------------------------------------------------------------------------------

interface SubagentState extends SubagentSpec {
  readonly status: SubagentStatus;
  readonly elapsedMs: number | undefined;
  readonly summary: string | undefined;
}

function subagentState(agent: SubagentSpec, call: ToolCall<"subagent">, stopped: ReadonlyArray<string>) {
  const result = call.output?.agents.find((candidate) => candidate.id === agent.id);
  const status: SubagentStatus = stopped.includes(agent.id) ? "stopped" : (result?.status ?? "running");
  return { ...agent, status, elapsedMs: result?.elapsedMs, summary: result?.summary } satisfies SubagentState;
}

const subagentActive = (status: SubagentStatus) => status === "running" || status === "waiting";

function subagentStatusLabel(status: SubagentStatus) {
  switch (status) {
    case "running":
      return "Running";
    case "waiting":
      return "Waiting";
    case "completed":
      return "Completed";
    case "failed":
      return "Failed";
    case "stopped":
      return "Stopped";
  }
}

/** `summarizeSubagentStatuses` of t3code: "2 done · 1 failed". */
function summarizeSubagentStatuses(agents: ReadonlyArray<SubagentState>) {
  const count = (test: (status: SubagentStatus) => boolean) =>
    agents.filter((agent) => test(agent.status)).length;
  const counts: ReadonlyArray<readonly [number, string]> = [
    [count(subagentActive), "working"],
    [count((status) => status === "completed"), "done"],
    [count((status) => status === "failed"), "failed"],
    [count((status) => status === "stopped"), "stopped"],
  ];
  return counts.flatMap(([n, word]) => (n > 0 ? [`${n} ${word}`] : [])).join(" · ");
}

/** `formatElapsedSeconds` of t3code's `AgentElapsed.tsx`. */
function formatElapsed(elapsedMs: number) {
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const minutes = Math.floor(seconds / 60);
  if (minutes === 0) return `${seconds}s`;
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  return `${hours}h ${String(minutes % 60).padStart(2, "0")}m`;
}

function LiveElapsed({ since }: { since: number }) {
  return <>{formatElapsed(useNow() - since)}</>;
}

/** The time of a subagent: its result, or the time since the run started while it still runs. */
function SubagentElapsed({ agent, liveSince }: { agent: SubagentState; liveSince: number | undefined }) {
  if (agent.elapsedMs !== undefined) return <>{formatElapsed(agent.elapsedMs)}</>;
  if (liveSince === undefined || !subagentActive(agent.status)) return null;
  return <LiveElapsed since={liveSince} />;
}

function SubagentAvatar({ children }: { children?: ReactNode }) {
  return (
    <span
      aria-hidden
      className="relative inline-flex size-6 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted ring-2 ring-background"
    >
      <RiRobot2Line className="size-3.5 text-muted-foreground" />
      {children}
    </span>
  );
}

function StatusDot({ status }: { status: SubagentStatus }) {
  return (
    <span
      className={cn(
        "absolute -right-px -bottom-px size-2 rounded-full ring-2 ring-background",
        subagentActive(status) && "bg-info",
        status === "completed" && "bg-success",
        status === "failed" && "bg-destructive",
        status === "stopped" && "bg-muted-foreground/60",
      )}
    />
  );
}

/** `SubagentTooltipContent` of t3code, without the model and the workspace that the mock lacks. */
function SubagentTooltip({ agent, elapsed }: { agent: SubagentState; elapsed: ReactNode }) {
  return (
    <TooltipContent className="flex-col items-start gap-1">
      <span className="font-medium">{agent.title}</span>
      <span className="inline-flex items-center gap-2 opacity-75">
        <RiRobot2Line aria-hidden className="size-3 shrink-0" />
        {agent.agent}
      </span>
      <span className="flex w-full items-center justify-between gap-4">
        <span className="lowercase">{subagentStatusLabel(agent.status)}</span>
        <span className="tabular-nums">{elapsed}</span>
      </span>
      {agent.summary !== undefined && (
        <span className="inline-flex items-center gap-2">
          <RiTerminalBoxLine aria-hidden className="size-3 shrink-0" />
          {agent.summary}
        </span>
      )}
    </TooltipContent>
  );
}

/** A15: one subagent: its status and summary, and Stop while it runs (`SubagentTimelineLink`). */
function SubagentRow({ agent, liveSince }: { agent: SubagentState; liveSince: number | undefined }) {
  const { actions } = useChatSession();
  const failed = agent.status === "failed";
  const statusLabel = subagentStatusLabel(agent.status);
  const elapsed = <SubagentElapsed agent={agent} liveSince={liveSince} />;
  return (
    <li>
      <Tooltip>
        <TooltipTrigger
          delay={200}
          render={
            <div className="group/subagent flex w-full min-w-0 items-center gap-2.5 rounded-md px-2 py-1.5" />
          }
        >
          <SubagentAvatar>
            <StatusDot status={agent.status} />
          </SubagentAvatar>
          <span className="min-w-0 flex-1">
            <span className="block min-w-0 truncate text-xs font-medium text-foreground">{agent.title}</span>
            <span
              className={cn(
                "block truncate text-[0.6875rem] leading-relaxed",
                failed ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {agent.summary ?? statusLabel}
            </span>
          </span>
          {agent.summary !== undefined && agent.status !== "completed" && (
            <span className={cn("shrink-0 text-xs", failed ? "text-destructive" : "text-muted-foreground")}>
              {statusLabel}
            </span>
          )}
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{elapsed}</span>
          {subagentActive(agent.status) && (
            <Button
              size="icon-xs"
              variant="ghost"
              aria-label={`Stop subagent ${agent.title}`}
              onClick={() => actions.stopSubagent(agent.id)}
            >
              <RiStopFill className="text-destructive" />
            </Button>
          )}
        </TooltipTrigger>
        <SubagentTooltip agent={agent} elapsed={elapsed} />
      </Tooltip>
    </li>
  );
}

/** `subagentGroupTiming`: the longest settled time, or the time since the run started. */
function SubagentGroupElapsed({
  agents,
  liveSince,
}: {
  agents: ReadonlyArray<SubagentState>;
  liveSince: number | undefined;
}) {
  if (agents.some((agent) => subagentActive(agent.status))) {
    return liveSince === undefined ? null : <LiveElapsed since={liveSince} />;
  }
  const longest = Math.max(0, ...agents.map((agent) => agent.elapsedMs ?? 0));
  return <>{formatElapsed(longest)}</>;
}

/** A15, SA-01: "3 subagents", with their statuses, avatars and time; it opens one row for each. */
export function SubagentGroup({ call, live }: { call: ToolCall<"subagent">; live: boolean }) {
  const { state } = useChatSession();
  const [visibility] = useToolCallVisibility();
  if (visibility === "zen") return null;
  const liveSince = live ? state.runStartedAt : undefined;
  const agents = call.input.agents.map((agent) => subagentState(agent, call, state.stoppedSubagents));
  const active = agents.some((agent) => subagentActive(agent.status));
  const failed = agents.some((agent) => agent.status === "failed");
  const label = plural(agents.length, "subagent");
  const statusSummary = summarizeSubagentStatuses(agents);
  const [onlyAgent] = agents;
  if (agents.length === 1 && onlyAgent !== undefined) {
    return (
      <ul className="flex flex-col">
        <SubagentRow agent={onlyAgent} liveSince={liveSince} />
      </ul>
    );
  }
  return (
    <Collapsible data-subagent-group="">
      <CollapsibleTrigger
        aria-label={`${label}, ${statusSummary}`}
        className={cn(
          "group/subagents flex w-full min-w-0 cursor-pointer items-center gap-2.5 py-2 pr-3.25 text-left transition-opacity hover:opacity-100 aria-expanded:text-foreground aria-expanded:opacity-100",
          focusRing,
          active ? "text-foreground opacity-100" : "text-muted-foreground opacity-55",
        )}
      >
        <span aria-hidden className="flex shrink-0 items-center *:not-first:-ms-1.5">
          {agents.slice(0, 3).map((agent) => (
            <SubagentAvatar key={agent.id} />
          ))}
          {agents.length > 3 && (
            <span className="relative inline-flex size-6 items-center justify-center rounded-full bg-muted text-[0.625rem] font-medium text-muted-foreground ring-2 ring-background">
              +{agents.length - 3}
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-semibold">{label}</span>
          <span
            className={cn(
              "block truncate text-[0.625rem] text-muted-foreground",
              active && "text-info",
              !active && failed && "text-destructive",
            )}
          >
            {statusSummary}
          </span>
        </span>
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          <SubagentGroupElapsed agents={agents} liveSince={liveSince} />
        </span>
        <RiArrowDownSLine
          aria-hidden
          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded/subagents:rotate-180"
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="mt-1 mb-1 flex flex-col rounded-lg border border-border/60 bg-card/30 p-1">
          {agents.map((agent) => (
            <SubagentRow key={agent.id} agent={agent} liveSince={liveSince} />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}
