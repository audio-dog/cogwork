// PROTOTYPE — throwaway. The work log of the timeline of the chat home layout prototype (wayfinder
// ticket #1535): reasoning, tool calls, the working row, the folds, and the rows of single tools.
// After `WorkLog.tsx`, `TimelineWorkGroupRows.tsx`, `TimelineWorkEntryRow.tsx`,
// `TimelineToolActivityIcon.tsx`, `TimelineRowParts.tsx`, `V2ItemInspector.tsx`, `CommandBlock.tsx`,
// `CommandOutputPanel.tsx`, `FileReadResult.tsx`, `FileSearchResults.tsx`, `FileToolResult.tsx`,
// `MessagesTimeline.tsx`, `TimelineSystemDivider.tsx`, `V2LifecycleRow.tsx` and
// `TimelineV2EventRow.tsx` of t3code, with the labels of `summarizeToolGroup`,
// `contextCompactionLabel` and `workEntryHiddenByToolCallVisibility` of its client runtime.
// Delete this file with the other layout-prototype files.

import "./layout-prototype-work-log.css";
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiArrowRightSLine, RiBrainLine, RiCollapseDiagonalLine } from "@remixicon/react";
import type { UIMessage } from "@tanstack/ai-client";
import type { ReactNode } from "react";

import { useNow } from "../features/use-now";
import {
  type ToolCallVisibility,
  toolCallVisibilities,
  useToolCallVisibility,
} from "../store/layout-prototype-work-log";
import { useChatSession } from "./layout-prototype-chat-context";
import { ApprovalRow, McpSignInRow, QuestionRow, SecretRequestRow } from "./layout-prototype-requests";
import type { TimelineRow } from "./layout-prototype-timeline-rows";
import { HtmlRenderRow, PlanCard, SendToUserRow, WorktreeSetupCard } from "./layout-prototype-tool-cards";
import { CompactionRow, LifecycleRow } from "./layout-prototype-work-log-dividers";
import { SubagentGroup } from "./layout-prototype-work-log-subagents";
import {
  actionIcon,
  actionOf,
  callFailed,
  callLabel,
  callPending,
  failedLabel,
  shownCalls,
  summarizeToolGroup,
  summaryIcon,
} from "./layout-prototype-work-log-summaries";
import { ToolCallRow, ToolGroup, ViewedImages } from "./layout-prototype-work-log-tool-calls";
import {
  ActivityShimmerOverlay,
  DisclosureChevron,
  focusRing,
  LiveActivity,
  LiveWorkGroup,
  RowTimestamp,
  useRowClassName,
  WorkIcon,
  WorkLogLine,
} from "./layout-prototype-work-log-visual-system";
import { WorkflowsToolRow } from "./workflow-editor-prototype-chat-cards";

/** A8, A9: the tool calls of a turn, between two messages or other rows. */
export function WorkGroupRow({ row }: { row: Extract<TimelineRow, { kind: "work-group" }> }) {
  const [visibility] = useToolCallVisibility();
  const calls = shownCalls(row.calls, visibility);
  const [first] = calls;
  if (first === undefined) return null;
  const last = calls.at(-1) ?? first;
  const single = calls.length === 1 && !row.live;
  const summary = summarizeToolGroup(calls);
  const lastFailed = callFailed(last);
  const current = calls.findLast(callPending) ?? last;
  const liveLabel = callLabel(current, callPending(current));
  const headerLabel = row.live ? liveLabel : summary;
  return (
    <LiveWorkGroup value={row.live}>
      <div className="flex min-w-0 flex-col gap-1">
        {single && <ToolCallRow call={first} summary={actionOf(first) === "edit" ? summary : undefined} />}
        {!single && (
          <ToolGroup calls={calls} label={lastFailed ? failedLabel(headerLabel) : undefined}>
            {row.live ? (
              <LiveActivity icon={<WorkIcon icon={actionIcon(actionOf(current))} />} label={liveLabel} />
            ) : (
              <WorkLogLine icon={<WorkIcon icon={summaryIcon(calls)} />} label={summary} />
            )}
          </ToolGroup>
        )}
        <ViewedImages calls={calls} />
      </div>
    </LiveWorkGroup>
  );
}

// ---------------------------------------------------------------------------------------------
// A7: reasoning
// ---------------------------------------------------------------------------------------------

const flattenThought = (text: string) =>
  text
    .replace(/\*\*|`+|~~/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** `liveThoughtLine` of t3code: the bold heading of a thought, or its first sentence. */
function liveThoughtLine(markdown: string) {
  const heading = /^\s*\*\*([^*\r\n]+)\*\*[ \t]*\r?(?:\n|$)/.exec(markdown)?.[1];
  const text = flattenThought(heading ?? markdown);
  if (heading !== undefined) return text;
  const end = /[.?!]["'”’)]?(?=\s)/.exec(text);
  return end ? text.slice(0, end.index + end[0].length) : text;
}

function ThoughtRow({ text }: { text: string }) {
  const rowClassName = useRowClassName();
  const preview = flattenThought(text) || "Thought";
  return (
    <Collapsible className={rowClassName}>
      <CollapsibleTrigger
        className={cn("group/thought flex w-full min-w-0 cursor-pointer text-left", focusRing)}
      >
        <WorkLogLine
          icon={<WorkIcon icon={RiBrainLine} />}
          label={
            <>
              <span className="group-aria-expanded/thought:hidden">{preview}</span>
              <span className="hidden group-aria-expanded/thought:inline">Thought</span>
            </>
          }
          trailing={<DisclosureChevron group="thought" />}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="ms-7 max-h-96 cursor-auto overflow-auto px-0.5 py-1 select-text">
        <div className="rounded-md border border-border/45 bg-muted/15 p-2 text-xs whitespace-pre-wrap text-muted-foreground italic">
          {text}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A7: "Thinking" while the model thinks; then one line that opens the thought. */
export function ThinkingRow({ row }: { row: Extract<TimelineRow, { kind: "thinking" }> }) {
  const [visibility] = useToolCallVisibility();
  if (visibility === "zen") return null;
  if (row.live) return <LiveActivity icon={<WorkIcon icon={RiBrainLine} />} label="Thinking" />;
  return <ThoughtRow text={row.text} />;
}

// ---------------------------------------------------------------------------------------------
// A6: the working row
// ---------------------------------------------------------------------------------------------

/** `formatDuration` of t3code, from one minute up. */
function formatDuration(totalSeconds: number) {
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  if (hours === 0) return `${minutes}m ${seconds}s`;
  if (minutes > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return seconds > 0 ? `${hours}h ${seconds}s` : `${hours}h`;
}

/** `formatWorkingTimerNow` of t3code. */
function formatWorkingTimer(elapsedMs: number) {
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  return seconds < 60 ? `${seconds}s` : formatDuration(seconds);
}

function partsOfLiveTurn(messages: ReadonlyArray<UIMessage>) {
  const start = messages.findLastIndex((message) => message.role === "user") + 1;
  return messages
    .slice(start)
    .filter((message) => message.role === "assistant")
    .flatMap((message) => message.parts);
}

type MessagePart = UIMessage["parts"][number];

const isRunningCompaction = (part: MessagePart) =>
  part.type === "tool-call" && part.name === "compaction" && part.output === undefined;

/** `liveAnswerPreview` of t3code: the first line of the newest reply or thought of the turn. */
function liveAnswerPreview(parts: ReadonlyArray<MessagePart>) {
  return parts
    .flatMap((part) =>
      part.type === "text" || part.type === "thinking" ? [liveThoughtLine(part.content)] : [],
    )
    .findLast((line) => line !== "");
}

function WorkingTimer({ startedAt }: { startedAt: number }) {
  return <>{formatWorkingTimer(useNow() - startedAt)}</>;
}

/** `CompactingLabel` of t3code. */
function CompactingLabel({ startedAt }: { startedAt: number }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <RiCollapseDiagonalLine aria-hidden className="size-3" />
      <span>
        Compacting for <WorkingTimer startedAt={startedAt} />
      </span>
    </span>
  );
}

/** A6: "Working for 12s" while the turn runs. In Zen, the live answer preview shows above it. */
export function WorkingRow({ row }: { row: Extract<TimelineRow, { kind: "working" }> }) {
  const { state } = useChatSession();
  const [visibility] = useToolCallVisibility();
  const parts = partsOfLiveTurn(state.messages);
  const compacting = parts.some(isRunningCompaction);
  const label = compacting ? (
    <CompactingLabel startedAt={row.startedAt} />
  ) : (
    <span>
      Working for <WorkingTimer startedAt={row.startedAt} />
    </span>
  );
  return (
    <div className="flex min-w-0 flex-col gap-1">
      {visibility === "zen" && (
        <LiveActivity icon={<WorkIcon icon={RiBrainLine} />} label={liveAnswerPreview(parts) ?? "Thinking"} />
      )}
      <div className="border-b border-border/60 pt-1 pb-2">
        <div className="flex h-6 min-w-0 items-baseline gap-2 px-1 text-sm leading-relaxed text-muted-foreground tabular-nums">
          <span className="relative shrink-0 overflow-hidden whitespace-nowrap">
            {label}
            {compacting && <ActivityShimmerOverlay>{label}</ActivityShimmerOverlay>}
          </span>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// A10, A11, A12: the folds
// ---------------------------------------------------------------------------------------------

/** A10, A11: "Worked for 2m 10s" or "You stopped after 41s"; it opens the work of the turn. */
export function TurnFoldRow({ row }: { row: Extract<TimelineRow, { kind: "turn-fold" }> }) {
  const { actions } = useChatSession();
  const [visibility] = useToolCallVisibility();
  if (visibility === "zen") return null;
  const Chevron = row.open ? RiArrowDownSLine : RiArrowRightSLine;
  return (
    <div className="group/timeline-row border-b border-border/60 pe-0.5 pt-1 pb-2">
      <div className="relative flex items-center gap-1">
        <button
          type="button"
          aria-expanded={row.open}
          onClick={() => actions.toggleFold(row.id)}
          className={cn(
            "flex cursor-pointer items-center gap-1 px-1 text-sm leading-relaxed text-muted-foreground tabular-nums transition-colors select-none hover:text-foreground",
            focusRing,
          )}
        >
          <span>{row.label}</span>
          <Chevron aria-hidden className="size-3.5" />
        </button>
        {row.createdAt !== undefined && <RowTimestamp createdAt={row.createdAt} />}
      </div>
    </div>
  );
}

/** A12: the replies before a steer, closed in a box. */
export function AttemptFold({
  row,
  children,
}: {
  row: Extract<TimelineRow, { kind: "attempt" }>;
  children: ReactNode;
}) {
  return (
    <Collapsible className="flex min-w-0 flex-col rounded-md border border-border/60 bg-muted/20">
      <CollapsibleTrigger
        className={cn(
          "group/attempt flex w-full cursor-pointer items-center gap-2 px-2.5 py-2 text-left transition-colors select-none hover:bg-muted/35",
          focusRing,
        )}
      >
        <RiArrowRightSLine
          aria-hidden
          className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded/attempt:rotate-90"
        />
        <span className="text-xs font-medium text-foreground/80">{row.label}</span>
        <span className="text-[0.6875rem] text-muted-foreground">Cut off by a steer</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="flex min-w-0 flex-col gap-2 px-2.5 pt-1 pb-2.5">
        {children}
      </CollapsibleContent>
    </Collapsible>
  );
}

// ---------------------------------------------------------------------------------------------
// The rows of single tools
// ---------------------------------------------------------------------------------------------

/** A row for one tool that is not in a work group. */
export function ToolRow({ row }: { row: Extract<TimelineRow, { kind: "tool" }> }) {
  const { call } = row;
  switch (call.name) {
    case "request_approval":
      return <ApprovalRow call={call} />;
    case "ask_user":
      return <QuestionRow call={call} />;
    case "request_secret":
      return <SecretRequestRow call={call} />;
    case "mcp_sign_in":
      return <McpSignInRow call={call} />;
    case "plan":
      return <PlanCard call={call} />;
    case "html_render":
      return <HtmlRenderRow call={call} />;
    case "worktree_setup":
      return <WorktreeSetupCard call={call} />;
    case "send_to_user":
      return <SendToUserRow call={call} />;
    case "subagent":
      return <SubagentGroup call={call} live={row.live} />;
    case "compaction":
      return <CompactionRow call={call} />;
    case "lifecycle":
      return <LifecycleRow call={call} />;
    case "workflows":
      return <WorkflowsToolRow call={call} live={row.live} />;
  }
}

// ---------------------------------------------------------------------------------------------
// A18: the setting for tool calls
// ---------------------------------------------------------------------------------------------

const visibilityLabel = (visibility: ToolCallVisibility) =>
  toolCallVisibilities.find((option) => option.value === visibility)?.label ?? "Show all";

/** A18: "Tool calls: Show all", a menu for the prototype bar. */
export function ToolCallVisibilityMenu() {
  const [visibility, setVisibility] = useToolCallVisibility();
  const choose = (value: string) => {
    const option = toolCallVisibilities.find((candidate) => candidate.value === value);
    if (option) setVisibility(option.value);
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button size="sm" variant="ghost" />}>
        Tool calls: {visibilityLabel(visibility)}
        <RiArrowDownSLine data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={visibility} onValueChange={choose}>
          {toolCallVisibilities.map((option) => (
            <DropdownMenuRadioItem key={option.value} value={option.value}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
