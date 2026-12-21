// PROTOTYPE — throwaway. The messages of the person and the replies of the agent in the timeline of
// the chat home layout prototype (wayfinder ticket #1535), after `TimelineUserMessageRow.tsx`,
// `TimelineAssistantRows.tsx`, `TimelineRowParts.tsx`, `MessageCopyButton.tsx`,
// `AssistantSelectionToolbar.tsx`, `UserMessageContextChips.tsx`, the revert dialog of
// `ChatOverlayHosts.tsx` and `timestampFormat.ts` of t3code.
// Delete this file with the other layout-prototype files.

import { Badge } from "@cogwork/ui/components/badge";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtomSet, useAtomValue } from "@effect/atom-react";
import { RiGitForkLine, RiReplyLine } from "@remixicon/react";

import { replySelectionAtom } from "../store/layout-prototype-messages";
import { useChatSession } from "./layout-prototype-chat-context";
import { usePrototype } from "./layout-prototype-context";
import { ChatMarkdown } from "./layout-prototype-markdown";
import { AutomationRow, OwnMessageRow, type PersonTimelineRow } from "./layout-prototype-messages-person";
import {
  AuthorHeading,
  CopyMessageButton,
  firstLineOf,
  MessageAction,
  Timestamp,
} from "./layout-prototype-messages-row-parts";
import { SelectionToolbar } from "./layout-prototype-messages-selection-toolbar";
import type { TimelineRow } from "./layout-prototype-timeline-rows";

type AssistantTimelineRow = Extract<TimelineRow, { kind: "assistant-text" }>;

/** TL-9: a message of the person. */
export function PersonRow({ row }: { row: PersonTimelineRow }) {
  if (row.annotation.automation) return <AutomationRow row={row} />;
  return <OwnMessageRow row={row} />;
}

// ---------------------------------------------------------------------------------------------
// The reply of the agent
// ---------------------------------------------------------------------------------------------

/** C3: `AssistantStatusBadge` of t3code, which shows the status of the turn item. */
function InterruptedBadge() {
  return (
    <Badge variant="outline" className="font-mono">
      interrupted
    </Badge>
  );
}

/** C2: `AssistantMessageMeta` of t3code. */
function ReplyMeta({ row }: { row: AssistantTimelineRow }) {
  const { actions } = useChatSession();
  const prototype = usePrototype();
  const settledText = !row.streaming && row.text.trim() !== "";
  return (
    <div
      className={cn(
        "mt-1.5 flex items-center gap-2 text-xs tabular-nums opacity-0 transition-opacity duration-200 group-hover/assistant:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100",
      )}
    >
      {row.interrupted && <InterruptedBadge />}
      {settledText && <CopyMessageButton text={row.text} />}
      <MessageAction label="Fork from this response" onClick={() => prototype.actions.openThread("t-fork")}>
        <RiGitForkLine />
      </MessageAction>
      {settledText && (
        <MessageAction
          label="Reply to this response"
          onClick={() => actions.replyTo({ messageId: row.messageId, excerpt: firstLineOf(row.text) })}
        >
          <RiReplyLine />
        </MessageAction>
      )}
      {!row.streaming && row.createdAt && <Timestamp date={row.createdAt} />}
    </div>
  );
}

// Below this distance from the top of the window, the toolbar shows below the selection.
const TOOLBAR_ROOM_PX = 56;

/** C1, C2: a reply of the agent, and its actions below the last one of a turn. */
export function AssistantTextRow({ row }: { row: AssistantTimelineRow }) {
  const selection = useAtomValue(replySelectionAtom);
  const setSelection = useAtomSet(replySelectionAtom);
  const empty = row.final && !row.streaming && row.text.trim() === "";
  function captureSelection(source: HTMLDivElement) {
    const native = window.getSelection();
    const range = native && native.rangeCount > 0 && !native.isCollapsed ? native.getRangeAt(0) : undefined;
    const text = native?.toString().trim() ?? "";
    if (!range || text === "" || !source.contains(range.commonAncestorContainer)) {
      setSelection((current) => (current?.rowId === row.id ? null : current));
      return;
    }
    const rect = range.getBoundingClientRect();
    const below = rect.top < TOOLBAR_ROOM_PX;
    setSelection({
      rowId: row.id,
      messageId: row.messageId,
      text,
      // The edge of the reply, so that each selection in it shows the actions in one column.
      left: source.getBoundingClientRect().left,
      top: below ? rect.bottom + 8 : rect.top - 8,
      below,
    });
  }
  function listenForSelection(source: HTMLDivElement | null) {
    if (!source) return;
    const node = source;
    function capture() {
      captureSelection(node);
    }
    node.addEventListener("mouseup", capture);
    node.addEventListener("keyup", capture);
    return () => {
      node.removeEventListener("mouseup", capture);
      node.removeEventListener("keyup", capture);
    };
  }
  return (
    <div className="group/assistant relative min-w-0 px-1 py-0.5">
      <AuthorHeading>Cogwork</AuthorHeading>
      <div ref={listenForSelection}>
        <ChatMarkdown text={empty ? "(empty response)" : row.text} streaming={row.streaming} />
      </div>
      {row.interrupted && !row.final && (
        <div className="mt-1.5 flex">
          <InterruptedBadge />
        </div>
      )}
      {row.final && <ReplyMeta row={row} />}
      {selection?.rowId === row.id && <SelectionToolbar selection={selection} />}
    </div>
  );
}
