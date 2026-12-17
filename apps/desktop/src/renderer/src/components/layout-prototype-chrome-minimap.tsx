// PROTOTYPE — throwaway. The minimap of the timeline of the chat home layout prototype (wayfinder
// ticket #1535), after `TimelineMinimap.tsx`, `timelineMinimapItems.ts`, `timelineMinimapWheel.ts`,
// the minimap rules of `MessagesTimeline.logic.ts` and the fisheye of `MessagesTimeline.tsx` of
// t3code: a rail at the left edge with one mark for each turn of the person.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import {
  useMessageScroller,
  useMessageScrollerScrollable,
  useMessageScrollerVisibility,
} from "@cogwork/ui/components/message-scroller";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiArrowUpSLine } from "@remixicon/react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, ReactNode } from "react";

import { useMinimapActive } from "../store/layout-prototype-chrome";
import { type TimelineRow, turnStarts } from "./layout-prototype-timeline-rows";

interface MinimapItem {
  readonly id: string;
  /** The rows of the turn: the message of the person up to the next one. A long reply keeps its mark lit. */
  readonly rowIds: ReadonlyArray<string>;
  readonly userText: string;
  readonly assistantText: string | null;
}

/** `markdownPlainText` of t3code, short: one line of the text, without the markup. */
const plainText = (markdown: string) =>
  markdown
    .slice(0, 1500)
    .replaceAll(/```\w*/g, " ")
    .replaceAll(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replaceAll(/<[^>]+>/g, " ")
    .replaceAll(/[#>*_`~|$\\]/g, "")
    .replaceAll(/\s+/g, " ")
    .trim();

type PersonRow = ReturnType<typeof turnStarts>[number];

/** `deriveTimelineMinimapItems` of t3code: the text of the person, and the last reply of the turn. */
function minimapItem(
  rows: ReadonlyArray<TimelineRow>,
  person: PersonRow,
  next: PersonRow | undefined,
): MinimapItem {
  const turn = rows.slice(rows.indexOf(person), next ? rows.indexOf(next) : rows.length);
  const reply = turn.findLast((row) => row.kind === "assistant-text");
  const userText = person.message.parts.map((part) => (part.type === "text" ? part.content : "")).join("");
  return {
    id: person.id,
    rowIds: turn.map((row) => row.id),
    userText: plainText(userText),
    assistantText: reply?.kind === "assistant-text" ? plainText(reply.text) || null : null,
  };
}

function minimapItems(rows: ReadonlyArray<TimelineRow>) {
  const persons = turnStarts(rows);
  return persons.map((person, index) => minimapItem(rows, person, persons[index + 1]));
}

/** `TIMELINE_MINIMAP_ITEM_SPACING` and `TIMELINE_MINIMAP_MAX_HEIGHT_CSS` of t3code. */
const railHeight = (count: number) =>
  `min(${Math.max(1, (count - 1) * 8)}px, max(4rem, calc(100% - 14.75rem)))`;

const topPercent = (index: number, count: number) =>
  count <= 1 ? 0 : (Math.max(0, Math.min(index, count - 1)) / (count - 1)) * 100;

function indexFromPointer(event: ReactMouseEvent<HTMLElement>, count: number) {
  const rect = event.currentTarget.getBoundingClientRect();
  if (count <= 1 || rect.height <= 0) return 0;
  const progress = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
  return Math.round(progress * (count - 1));
}

const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function pixelsPerWheelUnit(event: WheelEvent, timeline: HTMLElement) {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) return 16;
  if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) return timeline.clientHeight;
  return 1;
}

/**
 * `forwardWheelToTimeline` of t3code. The copy of the event tells `MessageScroller` that the person
 * scrolls, so it stops following the end of the timeline.
 */
function forwardWheelToTimeline(event: WheelEvent, timeline: HTMLElement) {
  if (event.defaultPrevented || event.ctrlKey || event.deltaY === 0) return;
  if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
  event.preventDefault();
  const forwarded = new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    deltaX: event.deltaX,
    deltaY: event.deltaY,
    deltaZ: event.deltaZ,
    deltaMode: event.deltaMode,
    clientX: event.clientX,
    clientY: event.clientY,
    screenX: event.screenX,
    screenY: event.screenY,
    altKey: event.altKey,
    metaKey: event.metaKey,
    shiftKey: event.shiftKey,
  });
  if (!timeline.dispatchEvent(forwarded)) return;
  const precise = event.deltaMode === WheelEvent.DOM_DELTA_PIXEL || prefersReducedMotion();
  timeline.scrollBy({
    top: event.deltaY * pixelsPerWheelUnit(event, timeline),
    behavior: precise ? "instant" : "smooth",
  });
}

/** React listens to `wheel` as passive, so the rail adds its own listener to prevent the default. */
function wheelTarget(node: HTMLDivElement | null) {
  if (!node) return;
  const onWheel = (event: WheelEvent) => {
    const timeline = node.parentElement?.querySelector<HTMLElement>("[data-thread-timeline]");
    if (timeline) forwardWheelToTimeline(event, timeline);
  };
  node.addEventListener("wheel", onWheel, { passive: false });
  return () => node.removeEventListener("wheel", onWheel);
}

/** The fisheye of t3code: the mark under the pointer at full width, its neighbours shorter. */
function fisheyeScale(distance: number | null) {
  return cn(
    distance === 0 && "scale-x-100",
    distance === 1 && "scale-x-[0.667]",
    distance === 2 && "scale-x-[0.417]",
    (distance === null || distance > 2) && "scale-x-[0.333]",
  );
}

function TurnButton({
  label,
  side,
  disabled,
  onClick,
  className,
  children,
}: {
  label: string;
  side: "top" | "bottom";
  disabled: boolean;
  onClick: () => void;
  className: string;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            className={cn(
              "absolute left-1 z-10 inline-flex -translate-x-1/2 opacity-0 transition-opacity duration-150 focus-within:opacity-100 hover:opacity-100 motion-reduce:transition-none",
              className,
            )}
          />
        }
      >
        <Button aria-label={label} disabled={disabled} onClick={onClick} size="icon-xs" variant="ghost">
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side={side}>{label}</TooltipContent>
    </Tooltip>
  );
}

function Preview({ item, top }: { item: MinimapItem; top: number }) {
  return (
    <span className="pointer-events-none absolute left-8 w-80 -translate-y-1/2" style={{ top: `${top}%` }}>
      <span className="block rounded-xl bg-popover/90 p-3 text-left text-popover-foreground shadow-xl ring-1 ring-foreground/10 backdrop-blur-xl">
        <span className="block truncate text-sm leading-5 font-medium">
          {item.userText || "User message"}
        </span>
        {item.assistantText && (
          <span className="mt-1 line-clamp-3 text-sm leading-5 text-muted-foreground">
            {item.assistantText}
          </span>
        )}
      </span>
    </span>
  );
}

/** A17 */
export function Minimap({ rows }: { rows: ReadonlyArray<TimelineRow> }) {
  const { scrollToMessage } = useMessageScroller();
  const { currentAnchorId, visibleMessageIds } = useMessageScrollerVisibility();
  const scrollable = useMessageScrollerScrollable();
  const [activeIndex, setActiveIndex] = useMinimapActive();
  const items = minimapItems(rows);
  const visible = new Set(visibleMessageIds);

  const active = activeIndex !== null && activeIndex < items.length ? activeIndex : null;
  const activeItem = active === null ? undefined : items[active];
  const firstVisible = items.findIndex((item) => visible.has(item.id));
  const reading = items.findIndex((item) => item.id === currentAnchorId);
  const current = firstVisible === -1 ? reading : firstVisible;
  const previousItem = current > 0 ? items[current - 1] : undefined;
  const nextItem = current !== -1 && scrollable.end ? items[current + 1] : undefined;

  const select = (item: MinimapItem | undefined) => {
    if (!item) return;
    scrollToMessage(item.id, {
      align: "start",
      scrollMargin: 24,
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  };
  const moveActive = (delta: number) =>
    setActiveIndex(Math.max(0, Math.min(items.length - 1, (active ?? Math.max(current, 0)) + delta)));

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(items.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select(activeItem);
    }
  };
  const onEscape = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== "Escape" || active === null || event.defaultPrevented) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    event.stopPropagation();
    setActiveIndex(null);
  };
  const onPointerMove = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const index = indexFromPointer(event, items.length);
    if (index !== active) setActiveIndex(index);
  };

  return (
    <div
      ref={wheelTarget}
      data-testid="timeline-minimap"
      // `resolveTimelineMinimapHasPersistentGutter` of t3code: with a side gutter of 48px or more the
      // rail stays in view, and only a narrower gutter hides it until hover. The lane here always has
      // a 3rem inset, as t3code's lane does from 640px up. The rail spans the whole chat column, from
      // under the header (h-13) to the bottom of the window, so its marks centre on the window.
      data-persistent-gutter="true"
      className="group/minimap pointer-events-none absolute -top-13 bottom-0 left-0 z-40 w-18"
    >
      <div className="relative size-full select-none">
        <div
          className="pointer-events-auto absolute top-1/2 left-8 w-10 -translate-y-1/2"
          style={{ height: railHeight(items.length) }}
        >
          <TurnButton
            label="Previous turn"
            side="top"
            disabled={!previousItem}
            onClick={() => select(previousItem)}
            className="bottom-[calc(100%+6px)]"
          >
            <RiArrowUpSLine />
          </TurnButton>
          <button
            type="button"
            aria-label={`Jump to message: ${activeItem?.userText || "User message"}`}
            className="absolute inset-y-0 left-0 w-full cursor-pointer bg-transparent before:absolute before:inset-x-0 before:-inset-y-1 before:content-[''] focus-visible:ring-2 focus-visible:ring-ring/70 focus-visible:outline-none focus-visible:ring-inset"
            onBlur={() => setActiveIndex(null)}
            onFocus={() => setActiveIndex(active ?? Math.max(current, 0))}
            onClick={(event) => {
              select(items[indexFromPointer(event, items.length)]);
              event.currentTarget.blur();
            }}
            onKeyDownCapture={onEscape}
            onKeyDown={onKeyDown}
            onMouseLeave={() => setActiveIndex(null)}
            onMouseMove={onPointerMove}
            onMouseDown={(event) => event.preventDefault()}
          >
            {items.map((item, index) => (
              <span
                key={item.id}
                aria-hidden
                data-in-view={item.rowIds.some((id) => visible.has(id))}
                className={cn(
                  "pointer-events-none absolute left-0 h-0.5 w-6 origin-left -translate-y-1/2 rounded-full transition-transform duration-150 after:absolute after:inset-0 after:rounded-full after:bg-foreground/55 after:opacity-0 after:transition-opacity after:duration-150 data-[in-view=true]:after:opacity-100 motion-reduce:transition-none motion-reduce:after:transition-none",
                  index === active ? "bg-muted-foreground/60" : "bg-muted-foreground/25",
                  fisheyeScale(active === null ? null : Math.abs(index - active)),
                )}
                style={{ top: `${topPercent(index, items.length)}%` }}
              />
            ))}
            {activeItem && active !== null && (
              <Preview item={activeItem} top={topPercent(active, items.length)} />
            )}
          </button>
          <TurnButton
            label="Next turn"
            side="bottom"
            disabled={!nextItem}
            onClick={() => select(nextItem)}
            className="top-[calc(100%+6px)]"
          >
            <RiArrowDownSLine />
          </TurnButton>
        </div>
      </div>
    </div>
  );
}
