// PROTOTYPE — throwaway. The timeline of the open thread of the chat home layout prototype
// (wayfinder ticket #1535), after `MessagesTimeline.tsx`, `TimelineOverlays.tsx` and
// `TimelineSystemDivider.tsx` of t3code. `MessageScroller` owns the scroll: it follows new output
// while the reader is at the end (TL-3), it puts a new turn near the top, and it keeps the place of
// the reader when earlier turns load (TL-2).
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
  useMessageScroller,
  useMessageScrollerVisibility,
} from "@cogwork/ui/components/message-scroller";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiChat3Line, RiRobot2Line } from "@remixicon/react";
import { type ReactNode, type UIEvent, useRef } from "react";

import { type ToolCallVisibility, useToolCallVisibility } from "../store/layout-prototype-work-log";
import { useChatSession } from "./layout-prototype-chat-context";
import { FindBar, ThreadDetailsCard, TimelineMinimap } from "./layout-prototype-chrome";
import { chatLane, chatLaneContent, QueuedMessages, ThreadComposer } from "./layout-prototype-composer";
import { ReplyBanner } from "./layout-prototype-composer-parts";
import { usePrototype } from "./layout-prototype-context";
import { threadById } from "./layout-prototype-data";
import { AssistantTextRow, PersonRow } from "./layout-prototype-messages";
import { BannerLane, ComposerBanners, RunBanner, ThreadStatusLines } from "./layout-prototype-notices";
import { pendingQuestions } from "./layout-prototype-pending";
import { ChildApprovals, QuestionPanel } from "./layout-prototype-requests";
import { type TimelineRow, timelineRows } from "./layout-prototype-timeline-rows";
import {
  AttemptFold,
  ThinkingRow,
  ToolRow,
  TurnFoldRow,
  WorkGroupRow,
  WorkingRow,
} from "./layout-prototype-work-log";

/** `TimelineSystemDivider` of t3code: a centred chip between two rules. */
function SystemDivider({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-xs text-muted-foreground">
      <span aria-hidden className="h-px flex-1 bg-border" />
      <span className="flex min-w-0 items-center gap-1.5">{children}</span>
      <span aria-hidden className="h-px flex-1 bg-border" />
    </div>
  );
}

/** A16, TH-42: the first line of a fork, a side chat or a subagent. */
function ParentDivider() {
  const { meta } = useChatSession();
  const { actions } = usePrototype();
  const { parent } = meta.thread;
  if (!parent) return null;
  const parentThread = threadById(parent.id);
  const subagent = parent.relation === "Subagent";
  return (
    <SystemDivider>
      {subagent ? (
        <RiRobot2Line className="size-3.5 shrink-0" />
      ) : (
        <RiChat3Line className="size-3.5 shrink-0" />
      )}
      <span className="shrink-0">{subagent ? "Subagent of" : "Context from"}</span>
      <Button
        size="xs"
        variant="link"
        className="h-auto min-w-0 p-0 text-xs text-foreground"
        aria-label="Open parent thread"
        onClick={() => actions.openThread(parentThread.id)}
      >
        <span className="truncate">{parentThread.title}</span>
      </Button>
    </SystemDivider>
  );
}

/**
 * TL-2. The earlier turns go in above the reader, so the turn that was first in view stays in place.
 * The viewport does not do this itself (`preserveScrollOnPrepend`): it also takes a fold that opens
 * above the view for a prepend, and a Stop then moved the view to the top.
 */
function LoadEarlierRow() {
  const { actions } = useChatSession();
  const { scrollToMessage } = useMessageScroller();
  const { visibleMessageIds } = useMessageScrollerVisibility();
  function loadEarlier() {
    const keep = visibleMessageIds.find((id) => id !== "load-earlier");
    actions.loadEarlierTurns();
    if (keep) requestAnimationFrame(() => scrollToMessage(keep, { align: "start" }));
  }
  return (
    <SystemDivider>
      <Button
        size="xs"
        variant="ghost"
        className="text-muted-foreground"
        aria-label="Load earlier turns"
        onClick={loadEarlier}
      >
        Load earlier turns
      </Button>
    </SystemDivider>
  );
}

function RowView({ row }: { row: TimelineRow }) {
  switch (row.kind) {
    case "person":
      return <PersonRow row={row} />;
    case "assistant-text":
      return <AssistantTextRow row={row} />;
    case "thinking":
      return <ThinkingRow row={row} />;
    case "work-group":
      return <WorkGroupRow row={row} />;
    case "tool":
      return <ToolRow row={row} />;
    case "turn-fold":
      return <TurnFoldRow row={row} />;
    case "attempt":
      return (
        <AttemptFold row={row}>
          {row.rows.map((child) => (
            <RowView key={child.id} row={child} />
          ))}
        </AttemptFold>
      );
    case "working":
      return <WorkingRow row={row} />;
    case "load-earlier":
      return <LoadEarlierRow />;
  }
}

/** The space below a row, as `MessagesTimeline` gives it: more after a message, less in the work log. */
function rowSpacing(row: TimelineRow) {
  return cn(
    row.kind === "person" && (row.groupedWithNext ? "pb-1" : "pb-4"),
    row.kind === "assistant-text" && "pb-4",
    row.kind === "turn-fold" && "pb-2",
    row.kind === "attempt" && "pb-4",
    row.kind === "tool" && "pb-2",
    (row.kind === "thinking" || row.kind === "work-group" || row.kind === "working") && "pb-1",
    row.kind === "load-earlier" && "pb-4",
  );
}

/** A5 */
function EmptyTimeline() {
  return (
    <div className="flex h-full items-center justify-center pb-24">
      <p className="text-sm text-muted-foreground">Send a message to start the conversation.</p>
    </div>
  );
}

const pluralQueued = (count: number) => `${count} queued`;

/** A2: "Scroll to end", with the count of the queued messages that wait below. */
function ScrollToEnd() {
  const { state } = useChatSession();
  if (state.findOpen) return null;
  return (
    <MessageScrollerButton
      size="sm"
      variant="outline"
      className="bottom-3 h-7 gap-1.5 rounded-full px-3 text-xs font-medium shadow-sm"
    >
      <RiArrowDownSLine data-icon="inline-start" />
      Scroll to end
      {state.queue.length > 0 && (
        <span className="text-muted-foreground">· {pluralQueued(state.queue.length)}</span>
      )}
    </MessageScrollerButton>
  );
}

/** `MessagesTimeline` of t3code remembers that the reader was at the end, not the row at the top. */
const atEnd = "end";
const endThreshold = 8;

/**
 * TL-3: the thread opens at the place where the person left it. The anchor is read one time, when the
 * timeline mounts; a scroll after that records a new anchor and must not move the view again.
 */
function useRestoredPosition() {
  const { state, actions } = useChatSession();
  const { scrollToMessage } = useMessageScroller();
  const { currentAnchorId } = useMessageScrollerVisibility();
  const restoreTo = useRef(state.scrollAnchor).current;
  return {
    restoreRef: (node: HTMLDivElement | null) => {
      if (!node || !restoreTo || restoreTo === atEnd) return;
      requestAnimationFrame(() => scrollToMessage(restoreTo, { align: "start", scrollMargin: 24 }));
    },
    onScroll: (event: UIEvent<HTMLDivElement>) => {
      const viewport = event.currentTarget;
      const reachedEnd = viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - endThreshold;
      const anchor = reachedEnd ? atEnd : currentAnchorId;
      if (anchor && anchor !== state.scrollAnchor) actions.rememberScroll(anchor);
    },
  };
}

type WorkingTimelineRow = Extract<TimelineRow, { kind: "working" }>;

const isWorking = (row: TimelineRow): row is WorkingTimelineRow => row.kind === "working";

/**
 * The working row is in the footer item, not an item of its own. When a Stop swaps the working row
 * for a fold row, the item count stays the same, and `MessageScroller` takes that for a replaced turn:
 * it scrolls to the first turn start that it has not anchored yet, which is the oldest one.
 */
const isListItem = (row: TimelineRow) => !isWorking(row);

function TimelineView({ rows }: { rows: ReadonlyArray<TimelineRow> }) {
  const { meta } = useChatSession();
  const working = rows.find(isWorking);
  const { restoreRef, onScroll } = useRestoredPosition();
  if (rows.length === 0 && !meta.thread.parent) return <EmptyTimeline />;
  return (
    <MessageScroller>
      <MessageScrollerViewport onScroll={onScroll} preserveScrollOnPrepend={false} data-thread-timeline="">
        <MessageScrollerContent ref={restoreRef} className={cn(chatLane, "gap-0 pt-6 pb-4")}>
          {meta.thread.parent && (
            <MessageScrollerItem messageId="parent" className={cn(chatLaneContent, "pb-6")}>
              <ParentDivider />
            </MessageScrollerItem>
          )}
          {rows.filter(isListItem).map((row) => (
            <MessageScrollerItem
              key={row.id}
              messageId={row.id}
              scrollAnchor={row.kind === "person"}
              data-row-kind={row.kind}
              className={cn(chatLaneContent, rowSpacing(row))}
            >
              <RowView row={row} />
            </MessageScrollerItem>
          ))}
          <MessageScrollerItem messageId="footer" className={cn(chatLaneContent, "flex flex-col gap-2")}>
            {working && <WorkingRow row={working} />}
            <ThreadStatusLines />
            <QueuedMessages />
          </MessageScrollerItem>
        </MessageScrollerContent>
      </MessageScrollerViewport>
      <ScrollToEnd />
    </MessageScroller>
  );
}

/** The reply banner is an "attention" notice of t3code: it waits while a question owns the space. */
function ReplyAttachment() {
  const { state, meta } = useChatSession();
  if (!state.replyTarget || pendingQuestions(state.messages, meta).length > 0) return null;
  return <ReplyBanner target={state.replyTarget} />;
}

/**
 * `ComposerBanner.Dock` and `.Column` of t3code: the banners and the question drawer above the card,
 * inset by `--chat-composer-drawer-inset`. Each attachment tucks its bottom 1rem + 1px under the
 * next one, the last one under the card, and an attachment under another one joins it square.
 */
function ComposerDock() {
  return (
    <div
      data-composer-dock=""
      className="mx-auto -mb-[calc(1rem+1px)] flex w-[calc(100%-2*1.375rem)] flex-col empty:hidden [&>[data-slot=composer-banner-attachment]]:-mb-[calc(1rem+1px)] [&>[data-slot=composer-banner-attachment]+[data-slot=composer-banner-attachment]>[data-slot=composer-banner]]:rounded-t-none [&>[data-slot=composer-banner-attachment]+[data-slot=composer-banner-attachment]>[data-slot=composer-banner]]:border-t-0 [&>[data-slot=composer-banner-attachment]:last-child]:mb-0"
    >
      <ComposerBanners />
      <ReplyAttachment />
      <QuestionPanel />
    </div>
  );
}

function ComposerArea() {
  return (
    // The prototype bar floats over the bottom of the window. The space keeps the composer clear of it.
    <div className={cn(chatLane, "pb-16")}>
      <div className={cn(chatLaneContent, "flex flex-col gap-2")}>
        <ChildApprovals />
        <div className="flex flex-col">
          <ComposerDock />
          <ThreadComposer />
        </div>
      </div>
    </div>
  );
}

/**
 * A18, SH-05: in Zen, t3code shows no folds, and the reply that streams shows only as the live
 * preview of the working row.
 */
const shownIn = (visibility: ToolCallVisibility) => (row: TimelineRow) =>
  visibility !== "zen" || (row.kind !== "turn-fold" && !(row.kind === "assistant-text" && row.streaming));

/** The open thread: the banners, the timeline with its overlays, and the composer. */
export function OpenThread() {
  const { state, meta } = useChatSession();
  const [visibility] = useToolCallVisibility();
  const allRows = timelineRows({
    messages: state.messages,
    script: meta.script,
    running: state.running,
    runStartedAt: state.runStartedAt,
    runDurations: state.runDurations,
    interrupted: state.interrupted,
    shownTurns: state.shownTurns,
    foldsToggled: state.foldsToggled,
  });
  const rows = allRows.filter(shownIn(visibility));
  return (
    <MessageScrollerProvider autoScroll defaultScrollPosition="end" scrollMargin={24}>
      <div className="relative flex min-h-0 flex-1 flex-col">
        <TimelineMinimap rows={rows} />
        <RunBanner />
        <div className="@container relative min-h-0 flex-1">
          <BannerLane />
          <TimelineView rows={rows} />
          <FindBar />
          <ThreadDetailsCard />
        </div>
        <ComposerArea />
      </div>
    </MessageScrollerProvider>
  );
}
