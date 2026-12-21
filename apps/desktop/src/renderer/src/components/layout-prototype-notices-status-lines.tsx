// PROTOTYPE — throwaway. The status lines at the end of the timeline of the chat home layout
// prototype (wayfinder ticket #1535), after `ThreadActivityBanners.tsx`, `ThreadNow.tsx`,
// `ThreadStatusLine.tsx` and `useThreadLifecycle.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiAlarmLine,
  RiAlertLine,
  RiChat1Line,
  RiCheckboxCircleLine,
  RiFocus3Line,
  RiShieldLine,
  RiStopCircleLine,
} from "@remixicon/react";
import type { ComponentProps, ReactNode } from "react";

import { useNow } from "../features/use-now";
import { useNoticeChoices, useShownAt, useStopRequestedAt } from "../store/layout-prototype-notices";
import { useChatSession } from "./layout-prototype-chat-context";
import type { ThreadNotice } from "./layout-prototype-chat-scripts";
import { usePrototype } from "./layout-prototype-context";
import { InlineButton, type NoticeOf, noticeOf, trackCutOff } from "./layout-prototype-notices-inline";

/** `formatDuration` of t3code. */
function formatDuration(durationMs: number) {
  if (durationMs < 10_000) return `${Math.round(durationMs / 100) / 10}s`;
  const totalSeconds = Math.round(durationMs / 1_000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;
  if (hours === 0) return `${minutes}m ${seconds}s`;
  if (minutes > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return seconds > 0 ? `${hours}h ${seconds}s` : `${hours}h`;
}

/** `ThreadNowLine` of t3code: icon, title, detail, then actions. */
export function NowLine({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-thread-now-line=""
      className={cn(
        "flex w-full min-w-0 items-baseline gap-1.5 px-1 pb-2 text-xs text-muted-foreground transition-opacity duration-150 ease-out motion-reduce:transition-none starting:opacity-0 [&_svg]:size-3.5 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  );
}

export function NowLineIcon({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="flex size-3.5 shrink-0 items-center justify-center self-center">
      {children}
    </span>
  );
}

export function NowLineText({ children }: { children: ReactNode }) {
  return (
    <span ref={trackCutOff} className="min-w-0 truncate">
      {children}
    </span>
  );
}

export function NowLineDescription({ children }: { children: ReactNode }) {
  return (
    <>
      {" "}
      <span className="ms-0.5 text-muted-foreground/80">{children}</span>
    </>
  );
}

export function NowLineActions({ children }: { children: ReactNode }) {
  return <span className="ms-1.5 flex shrink-0 items-baseline gap-2.5">{children}</span>;
}

/** The time since the press on Stop, or since the line showed when the composer has none. */
function StopElapsed() {
  const { meta } = useChatSession();
  const requestedAt = useStopRequestedAt(meta.thread.id);
  const shownAt = useShownAt(`stop:${meta.thread.id}`);
  const now = useNow();
  return (
    <span className="tabular-nums">{formatDuration(Math.max(1_000, now - (requestedAt ?? shownAt)))}</span>
  );
}

/** E3, TC-06: `runStopNowItem` of t3code while the Harness has not answered the Stop. */
export function StoppingLine() {
  return (
    <NowLine>
      <NowLineIcon>
        <RiStopCircleLine />
      </NowLineIcon>
      <NowLineText>Stopping</NowLineText>
      <NowLineActions>
        <StopElapsed />
      </NowLineActions>
    </NowLine>
  );
}

/** E3: `runStopNowItem` of t3code once the Harness stops answering. */
export function UnresponsiveStopLine() {
  const { actions } = useChatSession();
  return (
    <NowLine role="alert">
      <NowLineIcon>
        <RiAlertLine className="text-warning-foreground" />
      </NowLineIcon>
      <NowLineText>
        Agent not responding to Stop
        <NowLineDescription>It may be short on memory. Force stop kills its processes.</NowLineDescription>
      </NowLineText>
      <NowLineActions>
        <StopElapsed />
        <InlineButton onClick={actions.forceStop}>Force stop</InlineButton>
      </NowLineActions>
    </NowLine>
  );
}

export const isChildWaiting = (notice: ThreadNotice): notice is NoticeOf<"child-waiting"> =>
  notice.kind === "child-waiting";

/** `childThreadInputsTitle` of t3code. */
function childWaitingTitle(children: ReadonlyArray<NoticeOf<"child-waiting">>) {
  const approvals = children.filter((child) => child.request === "approval").length;
  const sideChats = children.filter((child) => child.relation === "side chat").length;
  const need = needOf(approvals, children.length);
  if (children.length === 1) return sideChats === 1 ? `Side chat needs ${need}` : `Subagent needs ${need}`;
  return `${children.length} ${childKindOf(sideChats, children.length)} need ${need}`;
}

function needOf(approvals: number, count: number) {
  if (approvals === 0) return "input";
  return approvals === count ? "approval" : "you";
}

function childKindOf(sideChats: number, count: number) {
  if (sideChats === count) return "side chats";
  return sideChats === 0 ? "subagents" : "threads";
}

/** E5: `childInputNowItem` of t3code. The one line here that needs you gets the info colour. */
export function ChildWaitingLine({ waiting }: { waiting: ReadonlyArray<NoticeOf<"child-waiting">> }) {
  const { meta, actions } = usePrototype();
  const [first] = waiting;
  if (!first) return null;
  const openChild = (id: string) => {
    if (meta.threads.some((thread) => thread.id === id)) actions.openThread(id);
  };
  return (
    <NowLine role="alert">
      <NowLineIcon>
        {first.request === "approval" ? (
          <RiShieldLine className="text-info-foreground" />
        ) : (
          <RiChat1Line className="text-info-foreground" />
        )}
      </NowLineIcon>
      <NowLineText>
        {childWaitingTitle(waiting)}
        <NowLineDescription>
          {waiting.map((child, index) => (
            <span key={child.childId}>
              {index > 0 && " "}
              <span className="whitespace-nowrap">
                <InlineButton tone="muted" onClick={() => openChild(child.childId)}>
                  {child.childTitle}
                </InlineButton>
                {index < waiting.length - 1 && ","}
              </span>
            </span>
          ))}
        </NowLineDescription>
      </NowLineText>
      <NowLineActions>
        <InlineButton onClick={() => openChild(first.childId)}>
          {first.request === "approval" ? "Open approval" : "Open question"}
        </InlineButton>
      </NowLineActions>
    </NowLine>
  );
}

function goalTitle(working: boolean, resumed: boolean) {
  if (working) return "Pursuing goal";
  return resumed ? "Goal set" : "Goal paused";
}

/**
 * E9: `goalNowItem` of t3code. The mock goal has no status: it pursues while a turn runs and is
 * paused after, until the person resumes it.
 */
export function GoalLine({ notice }: { notice: NoticeOf<"goal"> }) {
  const { state, meta, actions } = useChatSession();
  const { choices, update } = useNoticeChoices(meta.thread.id);
  const canResume = !state.running && !choices.goalResumed;
  return (
    <NowLine>
      <NowLineIcon>
        <RiFocus3Line />
      </NowLineIcon>
      <NowLineText>
        <Popover>
          <PopoverTrigger openOnHover render={<InlineButton />}>
            {goalTitle(state.running, choices.goalResumed)}
          </PopoverTrigger>
          <PopoverContent side="top" aria-label="Goal objective">
            <p className="text-sm wrap-anywhere whitespace-pre-wrap">{notice.objective}</p>
          </PopoverContent>
        </Popover>
        <NowLineDescription>{notice.objective}</NowLineDescription>
      </NowLineText>
      <NowLineActions>
        {canResume && (
          <>
            <InlineButton onClick={() => update({ goalResumed: true })}>Resume</InlineButton>
            <span aria-hidden>·</span>
          </>
        )}
        <InlineButton tone="muted" onClick={() => actions.dismissNotice("goal")}>
          Clear
        </InlineButton>
      </NowLineActions>
    </NowLine>
  );
}

/** E6: `ThreadStatusLine` of t3code. */
function StatusLine({ children }: { children: ReactNode }) {
  return (
    <div
      data-chat-thread-status-line=""
      className="flex w-full min-w-0 items-center gap-1.5 px-1 pb-2 text-xs text-muted-foreground [&_svg]:size-3.5 [&_svg]:shrink-0"
    >
      {children}
    </div>
  );
}

function StatusLineAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <>
      <span aria-hidden="true">·</span>
      <InlineButton onClick={onClick}>{label}</InlineButton>
    </>
  );
}

/** E6, TH-11: snoozed, settled, or woke from a snooze. Only one shows. */
export function LifecycleLine() {
  const { state, meta, actions } = useChatSession();
  const prototype = usePrototype();
  const snoozed = noticeOf(state.notices, "snoozed");
  const settled = noticeOf(state.notices, "settled");
  const woke = noticeOf(state.notices, "woke");
  if (snoozed) {
    return (
      <StatusLine>
        <RiAlarmLine />
        <span className="min-w-0 truncate">Snoozed, {snoozed.remaining} left</span>
        <StatusLineAction
          label="Wake now"
          onClick={() => {
            prototype.actions.actOnThread(meta.thread.id, { kind: "wake" });
            actions.dismissNotice("snoozed");
          }}
        />
      </StatusLine>
    );
  }
  if (settled) {
    return (
      <StatusLine>
        <RiCheckboxCircleLine />
        <span className="min-w-0 truncate">Settled {settled.when}</span>
        <StatusLineAction
          label="Un-settle"
          onClick={() => {
            prototype.actions.actOnThread(meta.thread.id, { kind: "unsettle" });
            actions.dismissNotice("settled");
          }}
        />
      </StatusLine>
    );
  }
  if (!woke) return null;
  return (
    <StatusLine>
      <RiAlarmLine />
      <span className="min-w-0 truncate">Woke from snooze</span>
      <StatusLineAction label="Dismiss" onClick={() => actions.dismissNotice("woke")} />
    </StatusLine>
  );
}
