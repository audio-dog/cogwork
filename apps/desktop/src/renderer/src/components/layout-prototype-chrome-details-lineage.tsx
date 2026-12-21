// PROTOTYPE — throwaway. The lineage and side chats sections of the thread details card of the chat
// home layout prototype (wayfinder ticket #1535), after `ThreadRelationshipsControl.tsx` and
// `ThreadRelationshipIcon.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiArrowDownSLine,
  RiArrowRightLine,
  RiCornerLeftUpLine,
  RiGitForkLine,
  RiLayoutRightLine,
  RiQuestionAnswerLine,
  type RemixiconComponentType,
  RiRobot2Line,
  RiStopFill,
} from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";
import type { SubagentStatus } from "./layout-prototype-chat-tools";
import {
  DetailsSection,
  HintTooltip,
  iconClass,
  rowControl,
  statusText,
} from "./layout-prototype-chrome-details-section";
import { usePrototype } from "./layout-prototype-context";
import type { ThreadActivity } from "./layout-prototype-data";
import { subagentsOf } from "./layout-prototype-pending";

// ---------------------------------------------------------------------------------------------
// G3: lineage and side chats (`ThreadRelationshipsControl.tsx`)
// ---------------------------------------------------------------------------------------------

type RelationStatus = SubagentStatus | "idle";

/** `threadRelationshipStatusLabel` of t3code. */
const statusLabels: Readonly<Record<RelationStatus, string>> = {
  running: "Running",
  waiting: "Waiting",
  completed: "Done",
  failed: "Failed",
  stopped: "Stopped",
  idle: "Idle",
};

const threadStatuses: Readonly<Record<ThreadActivity, RelationStatus>> = {
  working: "running",
  waiting: "waiting",
  approval: "waiting",
  input: "waiting",
  failed: "failed",
  idle: "idle",
};

const isFinished = (status: RelationStatus) =>
  status === "completed" || status === "failed" || status === "stopped" || status === "idle";

/** `ThreadRelationshipIcon` of t3code: the icon of the relation, with a dot for its status. */
function RelationIcon({ icon: Icon, status }: { icon: RemixiconComponentType; status: RelationStatus }) {
  return (
    <span className="relative inline-flex size-4 shrink-0 items-center justify-center">
      <Icon aria-hidden className={iconClass} />
      <span
        aria-hidden
        className={cn(
          "absolute -right-1 -bottom-1 size-2 rounded-full border-2 border-popover",
          (status === "running" || status === "waiting") && "bg-info",
          status === "failed" && "bg-destructive",
          status === "completed" && "bg-success",
          (status === "stopped" || status === "idle") && "bg-muted-foreground/45",
        )}
      />
    </span>
  );
}

const formatElapsed = (ms: number) => {
  const seconds = Math.max(1, Math.round(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const rest = seconds % 60;
  return rest === 0 ? `${Math.floor(seconds / 60)}m` : `${Math.floor(seconds / 60)}m ${rest}s`;
};

interface ThreadRelation {
  readonly id: string;
  readonly title: string;
  readonly icon: RemixiconComponentType;
  readonly status: RelationStatus;
  readonly hint: string;
}

/** A parent, a fork or a side chat: a click opens the thread. */
function ThreadRelationRow({ relation }: { relation: ThreadRelation }) {
  const { actions } = usePrototype();
  return (
    <li className="group relative flex h-8 items-center rounded-lg">
      <HintTooltip
        title={relation.title}
        hint={relation.hint}
        trigger={
          <button type="button" className={rowControl} onClick={() => actions.openThread(relation.id)}>
            <RelationIcon icon={relation.icon} status={relation.status} />
            <span className="min-w-0 flex-1 truncate text-sm leading-4 font-medium text-foreground/85">
              {relation.title}
            </span>
            <RiArrowRightLine
              aria-hidden
              className="size-3 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
            />
            <span
              className={cn(
                statusText,
                relation.status === "failed" ? "text-destructive" : "text-muted-foreground",
              )}
            >
              {statusLabels[relation.status]}
            </span>
          </button>
        }
      />
    </li>
  );
}

interface SubagentRelation {
  readonly id: string;
  readonly title: string;
  readonly status: RelationStatus;
  readonly elapsedMs: number | undefined;
}

function StopSubagentButton({ subagent }: { subagent: SubagentRelation }) {
  const chat = useChatSession();
  return (
    <div className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 opacity-0 group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100">
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="icon-xs"
              variant="destructive"
              aria-label={`Stop subagent ${subagent.title}`}
              onClick={() => chat.actions.stopSubagent(subagent.id)}
            />
          }
        >
          <RiStopFill aria-hidden />
        </TooltipTrigger>
        <TooltipContent side="left">Stop subagent</TooltipContent>
      </Tooltip>
    </div>
  );
}

/** A subagent of this thread: a click opens it in the right panel; a running one has a stop square. */
function SubagentRow({ subagent }: { subagent: SubagentRelation }) {
  const { actions } = usePrototype();
  const running = subagent.status === "running" || subagent.status === "waiting";
  const showsElapsed = subagent.status !== "failed" && subagent.elapsedMs !== undefined;
  return (
    <li className="group relative flex h-8 items-center rounded-lg">
      <HintTooltip
        title={subagent.title}
        hint="Open subagent"
        trigger={
          <button type="button" className={rowControl} onClick={() => actions.showPanelTab("subagents")}>
            <RelationIcon icon={RiRobot2Line} status={subagent.status} />
            <span className="min-w-0 flex-1 truncate text-sm leading-4 font-medium text-foreground/85">
              {subagent.title}
            </span>
            <span
              className={cn(
                statusText,
                "tabular-nums",
                subagent.status === "failed" ? "text-destructive" : "text-muted-foreground",
                running && "group-focus-within:opacity-0 group-hover:opacity-0",
              )}
            >
              {showsElapsed && subagent.elapsedMs !== undefined
                ? formatElapsed(subagent.elapsedMs)
                : statusLabels[subagent.status]}
            </span>
          </button>
        }
      />
      {running && <StopSubagentButton subagent={subagent} />}
    </li>
  );
}

/** "Previous agents": the subagents that ended, below one row that opens them. */
function PreviousAgents({ subagents }: { subagents: ReadonlyArray<SubagentRelation> }) {
  const failed = subagents.filter((subagent) => subagent.status === "failed").length;
  return (
    <Collapsible>
      <CollapsibleTrigger className={cn(rowControl, "group/previous")}>
        <RiRobot2Line aria-hidden className={iconClass} />
        <span className="min-w-0 flex-1 truncate">Previous agents</span>
        {failed > 0 && <span className={cn(statusText, "text-destructive")}>{failed} failed</span>}
        <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums group-data-[panel-open]/previous:hidden">
          {subagents.length}
        </span>
        <RiArrowDownSLine
          aria-hidden
          className={cn(
            iconClass,
            "-rotate-90 transition-transform group-data-[panel-open]/previous:rotate-0",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul aria-label="Related threads" className="m-0 max-h-54 list-none overflow-y-auto p-0">
          {subagents.map((subagent) => (
            <SubagentRow key={subagent.id} subagent={subagent} />
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function useRelations() {
  const { meta } = usePrototype();
  const { state } = useChatSession();
  const { thread, threads } = meta;
  const parentThread = thread.parent
    ? threads.find((candidate) => candidate.id === thread.parent?.id)
    : undefined;
  const parent: ReadonlyArray<ThreadRelation> = parentThread
    ? [
        {
          id: parentThread.id,
          title: parentThread.title,
          icon: RiCornerLeftUpLine,
          status: threadStatuses[parentThread.activity],
          hint:
            thread.parent?.relation === "Subagent"
              ? "Open parent agent in this chat"
              : "Open parent thread in this chat",
        },
      ]
    : [];
  const children = threads.filter((candidate) => candidate.parent?.id === thread.id);
  const forks = children
    .filter((child) => child.parent?.relation === "fork")
    .map((child): ThreadRelation => ({
      id: child.id,
      title: child.title,
      icon: RiGitForkLine,
      status: threadStatuses[child.activity],
      hint: "Open fork in this chat",
    }));
  const sideChats = children
    .filter((child) => child.parent?.relation === "side chat")
    .map((child): ThreadRelation => ({
      id: child.id,
      title: child.title,
      icon: RiQuestionAnswerLine,
      status: threadStatuses[child.activity],
      hint: "Open side chat",
    }));
  const subagents = subagentsOf(state.messages).map((agent): SubagentRelation => ({
    id: agent.id,
    title: agent.title,
    status: state.stoppedSubagents.includes(agent.id) ? "stopped" : (agent.result?.status ?? "running"),
    elapsedMs: agent.result?.elapsedMs,
  }));
  return {
    related: [...parent, ...forks],
    active: subagents.filter((subagent) => !isFinished(subagent.status)),
    previous: subagents.filter((subagent) => isFinished(subagent.status)),
    sideChats,
  };
}

type Relations = ReturnType<typeof useRelations>;

function OpenSubagentsButton() {
  const { actions } = usePrototype();
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            size="icon-xs"
            variant="ghost"
            aria-label="Open subagents in panel"
            onClick={() => actions.showPanelTab("subagents")}
          />
        }
      >
        <RiLayoutRightLine aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="left">Open subagents in panel</TooltipContent>
    </Tooltip>
  );
}

export function LineageSection({ relations, className }: { relations: Relations; className?: string }) {
  const running = relations.active.filter((subagent) => subagent.status === "running").length;
  const hasSubagents = relations.active.length > 0 || relations.previous.length > 0;
  return (
    <DetailsSection
      title={running > 0 ? `Lineage · ${running} running` : "Lineage"}
      actions={hasSubagents && <OpenSubagentsButton />}
      className={className}
    >
      {relations.related.length + relations.active.length > 0 && (
        <ul aria-label="Related threads" className="m-0 max-h-54 list-none overflow-y-auto p-0">
          {relations.related.map((relation) => (
            <ThreadRelationRow key={relation.id} relation={relation} />
          ))}
          {relations.active.map((subagent) => (
            <SubagentRow key={subagent.id} subagent={subagent} />
          ))}
        </ul>
      )}
      {relations.previous.length > 0 && <PreviousAgents subagents={relations.previous} />}
    </DetailsSection>
  );
}

export function SideChatsSection({
  sideChats,
  className,
}: {
  sideChats: ReadonlyArray<ThreadRelation>;
  className?: string;
}) {
  const running = sideChats.filter((sideChat) => sideChat.status === "running").length;
  return (
    <DetailsSection
      title={running > 0 ? `Side chats · ${running} running` : "Side chats"}
      className={className}
    >
      <ul aria-label="Related threads" className="m-0 max-h-54 list-none overflow-y-auto p-0">
        {sideChats.map((sideChat) => (
          <ThreadRelationRow key={sideChat.id} relation={sideChat} />
        ))}
      </ul>
    </DetailsSection>
  );
}
