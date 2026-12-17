// PROTOTYPE — throwaway. Find in thread for the chat home layout prototype (wayfinder ticket #1535),
// after `ThreadFindBar.tsx`, `threadFind.ts` and `threadFindHighlights.ts` of t3code. It searches the
// text of the timeline, and counts the matches in the work of a folded turn; a step to such a match
// opens the fold. The CSS Custom Highlight API paints the matches, so the DOM does not change.
// Delete this file with the other layout-prototype files.

import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@cogwork/ui/components/input-group";
import { useMessageScroller } from "@cogwork/ui/components/message-scroller";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine, RiArrowUpSLine, RiCloseLine } from "@remixicon/react";
import * as Predicate from "effect/Predicate";
import { type KeyboardEvent as ReactKeyboardEvent, useRef } from "react";

import { useFindMatches } from "../store/layout-prototype-chrome";
import { useChatSession } from "./layout-prototype-chat-context";
import type { AnyToolCall } from "./layout-prototype-chat-tools";
import { type TimelineInput, type TimelineRow, timelineRows } from "./layout-prototype-timeline-rows";

import "./layout-prototype-chrome.css";

const matchHighlight = "thread-find";
const activeHighlight = "thread-find-active";

type FindMatch =
  | { readonly kind: "text"; readonly itemId: string; readonly range: Range }
  | { readonly kind: "folded"; readonly foldId: string };

/** The offsets of `needle` in `text`, without overlap. */
function offsetsOf(text: string, needle: string, from = 0): ReadonlyArray<number> {
  const at = text.indexOf(needle, from);
  if (at === -1) return [];
  return [at, ...offsetsOf(text, needle, at + needle.length)];
}

const countIn = (texts: ReadonlyArray<string>, needle: string) =>
  texts.reduce((count, text) => count + offsetsOf(text.toLowerCase(), needle).length, 0);

/** The text fields of a tool input: the command, the path, the query. A row shows these. */
const stringsOf = (input: AnyToolCall["input"]): ReadonlyArray<string> =>
  Object.values(input).filter(Predicate.isString);

function rowTexts(row: TimelineRow): ReadonlyArray<string> {
  if (row.kind === "assistant-text" || row.kind === "thinking") return [row.text];
  if (row.kind === "work-group") return row.calls.flatMap((call) => stringsOf(call.input));
  if (row.kind === "tool") return stringsOf(row.call.input);
  if (row.kind === "attempt") return row.rows.flatMap(rowTexts);
  return [];
}

/** The rows after the fold in the timeline with every fold open, up to the next row that shows now. */
function hiddenRowsOf(foldId: string, opened: ReadonlyArray<TimelineRow>, shown: ReadonlySet<string>) {
  const after = opened.slice(opened.findIndex((row) => row.id === foldId) + 1);
  const end = after.findIndex((row) => shown.has(row.id));
  return end === -1 ? after : after.slice(0, end);
}

/** The rows that each closed fold hides, by fold id. */
function foldedRows(input: TimelineInput) {
  const rows = timelineRows(input);
  const closed = rows.flatMap((row) => (row.kind === "turn-fold" && !row.open ? [row.id] : []));
  const opened = timelineRows({
    ...input,
    foldsToggled: [
      ...input.foldsToggled.filter((id) => !closed.includes(id)),
      ...closed.filter((id) => !input.foldsToggled.includes(id)),
    ],
  });
  const shown = new Set(rows.map((row) => row.id));
  return new Map(closed.map((foldId) => [foldId, hiddenRowsOf(foldId, opened, shown)]));
}

const isShown = (node: Text) => !node.parentElement?.closest("[aria-hidden='true']");

function textNodesOf(element: Element) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: Array<Text> = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (node instanceof Text && isShown(node)) nodes.push(node);
  }
  return nodes;
}

function rangeOf(node: Text, at: number, length: number) {
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, at + length);
  return range;
}

/** The items of the timeline, in order: one for each row, the parent line and the footer included. */
const itemsOf = (timeline: HTMLElement) =>
  [...timeline.querySelectorAll<HTMLElement>("[data-message-id]")].filter(
    (item) => !item.parentElement?.closest("[data-message-id]"),
  );

/** The matches of one item. A closed fold puts the matches that it hides after its own. */
function matchesInItem(item: HTMLElement, needle: string, folded: ReadonlyMap<string, number>) {
  const itemId = item.dataset.messageId ?? "";
  const visible = textNodesOf(item).flatMap((node) =>
    offsetsOf(node.data.toLowerCase(), needle).map((at): FindMatch => ({
      kind: "text",
      itemId,
      range: rangeOf(node, at, needle.length),
    })),
  );
  const hidden = Array.from({ length: folded.get(itemId) ?? 0 }, (): FindMatch => ({
    kind: "folded",
    foldId: itemId,
  }));
  return [...visible, ...hidden];
}

/** The matches in the order of the timeline. */
const findMatches = (timeline: HTMLElement, needle: string, folded: ReadonlyMap<string, number>) =>
  itemsOf(timeline).flatMap((item) => matchesInItem(item, needle, folded));

/** Puts the focus in the find field after the bar mounts, and selects the query. */
export function focusFindField() {
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLInputElement>("[data-thread-find-bar] input");
    field?.focus();
    field?.select();
  });
}

const supportsHighlights = () => "highlights" in CSS;

function paint(matches: ReadonlyArray<FindMatch>, index: number) {
  if (!supportsHighlights()) return;
  const active = matches[index];
  const ranges = matches.flatMap((match) => (match.kind === "text" && match !== active ? [match.range] : []));
  CSS.highlights.set(matchHighlight, new Highlight(...ranges));
  CSS.highlights.set(activeHighlight, new Highlight(...(active?.kind === "text" ? [active.range] : [])));
}

function clearPaint() {
  if (!supportsHighlights()) return;
  CSS.highlights.delete(matchHighlight);
  CSS.highlights.delete(activeHighlight);
}

/** Moves the view so that the range is in its middle. */
function centerRange(timeline: HTMLElement, range: Range) {
  const rect = range.getBoundingClientRect();
  const view = timeline.getBoundingClientRect();
  timeline.scrollTop += rect.top + rect.height / 2 - (view.top + view.height / 2);
}

const clampIndex = (index: number, total: number) =>
  total === 0 ? 0 : Math.min(Math.max(0, index), total - 1);

const stepIndex = (index: number, total: number, delta: number) =>
  (((clampIndex(index, total) + delta) % total) + total) % total;

/** `formatThreadFindCount` of t3code. */
const findCount = (index: number, total: number) =>
  total === 0 ? "0/0" : `${clampIndex(index, total) + 1}/${total}`;

/** C13: the find bar at the top right of the timeline. */
export function ThreadFindBar() {
  const { state, actions, meta } = useChatSession();
  const bar = useRef<HTMLElement | null>(null);
  const { scrollToMessage } = useMessageScroller();
  const [matchCount, setMatchCount] = useFindMatches();
  const input: TimelineInput = {
    messages: state.messages,
    script: meta.script,
    running: state.running,
    runStartedAt: state.runStartedAt,
    runDurations: state.runDurations,
    interrupted: state.interrupted,
    shownTurns: state.shownTurns,
    foldsToggled: state.foldsToggled,
  };

  const timelineOf = (bar: Element | null | undefined) =>
    bar?.parentElement?.querySelector<HTMLElement>("[data-thread-timeline]") ?? null;
  const timeline = () => timelineOf(bar.current);

  /** The count of the matches that each closed fold hides, except the one that opens now. */
  const foldedCounts = (needle: string, opening?: string) =>
    new Map(
      [...foldedRows(input)].map(([foldId, rows]) => [
        foldId,
        foldId === opening ? 0 : countIn(rows.flatMap(rowTexts), needle),
      ]),
    );

  const search = (query: string, index: number, opening?: string) => {
    const needle = query.trim().toLowerCase();
    const root = timeline();
    if (needle === "" || !root) {
      clearPaint();
      setMatchCount(0);
      return [];
    }
    const matches = findMatches(root, needle, foldedCounts(needle, opening));
    setMatchCount(matches.length);
    paint(matches, clampIndex(index, matches.length));
    return matches;
  };

  const reveal = (match: FindMatch | undefined) => {
    const root = timeline();
    if (match?.kind !== "text" || !root) return;
    scrollToMessage(match.itemId, { align: "center" });
    requestAnimationFrame(() => centerRange(root, match.range));
  };

  const goTo = (query: string, index: number) => {
    const matches = search(query, index);
    const match = matches[clampIndex(index, matches.length)];
    if (match?.kind !== "folded") {
      reveal(match);
      return;
    }
    actions.toggleFold(match.foldId);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const opened = search(query, index, match.foldId);
        reveal(opened[clampIndex(index, opened.length)]);
      }),
    );
  };

  const step = (delta: number) => {
    const total = search(state.findQuery, state.findIndex).length;
    if (total === 0) return;
    const next = stepIndex(state.findIndex, total, delta);
    actions.setFindIndex(next);
    goTo(state.findQuery, next);
  };

  /** A new query starts at the first match that shows; typing opens a fold only when no match shows. */
  const onQueryChange = (query: string) => {
    actions.setFindQuery(query);
    const first = Math.max(
      0,
      search(query, 0).findIndex((match) => match.kind === "text"),
    );
    if (first > 0) actions.setFindIndex(first);
    goTo(query, first);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      step(event.shiftKey ? -1 : 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      actions.closeFind();
    }
  };

  /** Paints the matches when the bar mounts, and again after each render, as the timeline grows. */
  const paintOnRender = (node: HTMLElement | null) => {
    bar.current = node;
    const root = timelineOf(node);
    const needle = state.findQuery.trim().toLowerCase();
    if (!root || needle === "") return clearPaint;
    const matches = findMatches(root, needle, foldedCounts(needle));
    if (matches.length !== matchCount) setMatchCount(matches.length);
    paint(matches, clampIndex(state.findIndex, matches.length));
    return clearPaint;
  };

  const hasQuery = state.findQuery.trim() !== "";
  const noResults = hasQuery && matchCount === 0;
  return (
    <search
      ref={paintOnRender}
      aria-label="Find in thread"
      data-thread-find-bar=""
      className="absolute top-3 right-3 z-40 w-[min(17.5rem,calc(100%-1.5rem))] transition-opacity duration-150 ease-out motion-reduce:transition-none starting:opacity-0"
    >
      <InputGroup className="h-9 bg-popover shadow-md">
        <InputGroupInput
          type="search"
          value={state.findQuery}
          aria-label="Find in thread"
          placeholder="Find in thread"
          maxLength={200}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
        />
        <InputGroupAddon align="inline-end">
          <output aria-live="polite" className="sr-only">
            {hasQuery ? findCount(state.findIndex, matchCount) : ""}
          </output>
          <span
            aria-hidden
            className={cn(
              "min-w-10 text-center text-xs tabular-nums",
              noResults ? "text-destructive" : "text-muted-foreground",
            )}
          >
            {hasQuery ? findCount(state.findIndex, matchCount) : ""}
          </span>
          <InputGroupButton
            size="icon-xs"
            aria-label="Previous match"
            disabled={!hasQuery || matchCount === 0}
            onClick={() => step(-1)}
          >
            <RiArrowUpSLine />
          </InputGroupButton>
          <InputGroupButton
            size="icon-xs"
            aria-label="Next match"
            disabled={!hasQuery || matchCount === 0}
            onClick={() => step(1)}
          >
            <RiArrowDownSLine />
          </InputGroupButton>
          <InputGroupButton size="icon-xs" aria-label="Close find" onClick={actions.closeFind}>
            <RiCloseLine />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </search>
  );
}
