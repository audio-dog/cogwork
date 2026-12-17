// PROTOTYPE — throwaway. The message rows of the person in the timeline of the chat home layout
// prototype (wayfinder ticket #1535), after `TimelineUserMessageRow.tsx` and the revert dialog of
// `ChatOverlayHosts.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@cogwork/ui/components/alert-dialog";
import { Bubble, BubbleContent } from "@cogwork/ui/components/bubble";
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Message, MessageContent, MessageFooter, MessageHeader } from "@cogwork/ui/components/message";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiArrowDownSLine,
  RiArrowGoForwardLine,
  RiCalendarScheduleLine,
  RiPencilLine,
} from "@remixicon/react";
import type { UIMessage } from "@tanstack/ai-client";

import {
  type ChatSessionContextValue,
  type SteerState,
  useChatSession,
} from "./layout-prototype-chat-context";
import { ChatMarkdown } from "./layout-prototype-markdown";
import {
  FileAttachment,
  ImageTiles,
  isDocumentPart,
  isImagePart,
} from "./layout-prototype-messages-attachments";
import { ContextChipView } from "./layout-prototype-messages-context-chips";
import {
  AuthorHeading,
  CopyMessageButton,
  firstLineOf,
  revealOnHover,
  Timestamp,
} from "./layout-prototype-messages-row-parts";
import type { TimelineRow } from "./layout-prototype-timeline-rows";
import { useTriggerSender } from "./workflow-editor-prototype-chat-details";

export type PersonTimelineRow = Extract<TimelineRow, { kind: "person" }>;

const textOf = (message: UIMessage) =>
  message.parts.map((part) => (part.type === "text" ? part.content : "")).join("");

// ---------------------------------------------------------------------------------------------
// The message of the person
// ---------------------------------------------------------------------------------------------

/** B3: `UserMessageIntentMarker` of t3code. */
function SteerMark({ state }: { state: Exclude<SteerState, "none"> }) {
  const waiting = state === "waiting";
  return (
    <Tooltip>
      <TooltipTrigger
        render={<MessageHeader className="justify-end gap-1 ps-0 pe-1 leading-none font-normal" />}
      >
        <RiArrowGoForwardLine aria-hidden className="size-3" />
        {waiting ? "Steer · waiting to be read" : "Steer"}
      </TooltipTrigger>
      <TooltipContent side="top">
        {waiting
          ? "Waiting for the agent to read this. It reads steers between steps, after a running command finishes."
          : "Steered the active turn"}
      </TooltipContent>
    </Tooltip>
  );
}

/** B4: `RevertUserMessageButton` and `RevertConfirmHost` of t3code. The prototype only puts the text back. */
function EditFromHere({ text }: { text: string }) {
  const { state, actions } = useChatSession();
  function editFromHere() {
    actions.setDraft(text);
  }
  return (
    <AlertDialog>
      <Tooltip>
        <TooltipTrigger
          render={
            <AlertDialogTrigger
              render={
                <Button size="xs" variant="ghost" aria-label="Edit from here" disabled={state.running} />
              }
            />
          }
        >
          <RiPencilLine />
        </TooltipTrigger>
        <TooltipContent side="top">Edit from here</TooltipContent>
      </Tooltip>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Edit from here?</AlertDialogTitle>
          <AlertDialogDescription>
            Rewind chat to before this message. Your prompt and attachments return to the composer. “Revert
            files too” also undoes your own edits.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogCancel variant="destructive" onClick={editFromHere}>
            Revert files too
          </AlertDialogCancel>
          <AlertDialogCancel variant="default" onClick={editFromHere}>
            Revert and keep changes
          </AlertDialogCancel>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// The fold clips at `max-h-44`, which is 11rem.
const FOLDED_HEIGHT_REM = 11;

/**
 * B2: `useTallEnoughToFold` of t3code. A message folds when its body is at least twice the folded
 * height, so that opening it at least doubles what shows. Only the DOM knows the height, so the
 * measure marks the fold with `data-foldable`, and CSS clips the body and shows the button.
 */
function watchFoldHeight(content: HTMLDivElement | null) {
  const fold = content?.closest("[data-message-fold]");
  if (!content || !fold) return;
  function measure() {
    if (!content || !fold) return;
    const remPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    fold.toggleAttribute("data-foldable", content.offsetHeight >= FOLDED_HEIGHT_REM * 2 * remPx);
  }
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(content);
  return () => observer.disconnect();
}

/** B2: `CollapsibleUserMessageBody` of t3code. */
function FoldableBody({ text }: { text: string }) {
  return (
    <Collapsible data-message-fold="" className="group/fold">
      <div className="relative group-data-[foldable]/fold:group-data-[closed]/fold:max-h-44 group-data-[foldable]/fold:group-data-[closed]/fold:overflow-hidden group-data-[foldable]/fold:group-data-[closed]/fold:[mask-image:linear-gradient(to_bottom,black_calc(100%-1.75rem),transparent)]">
        <div ref={watchFoldHeight}>
          <ChatMarkdown text={text} />
        </div>
      </div>
      <div className="mt-1.5 hidden items-center justify-end gap-2 group-data-[foldable]/fold:flex">
        <CollapsibleTrigger render={<Button size="xs" variant="ghost" className="-ms-1" />}>
          <span className="group-data-[open]/fold:hidden">Show full message</span>
          <span className="hidden group-data-[open]/fold:inline">Show less</span>
        </CollapsibleTrigger>
      </div>
    </Collapsible>
  );
}

/** B1: a steer that follows a steer does not show its mark again. */
function continuesSteer(row: PersonTimelineRow, { state, meta }: ChatSessionContextValue) {
  if (!row.groupedWithPrevious || meta.steerStateOf(row.message) === "none") return false;
  const index = state.messages.findIndex((candidate) => candidate.id === row.message.id);
  const previous = state.messages[index - 1];
  return previous !== undefined && meta.steerStateOf(previous) !== "none";
}

/** B1–B8: `UserTimelineRow` of t3code. */
export function OwnMessageRow({ row }: { row: PersonTimelineRow }) {
  const session = useChatSession();
  const text = textOf(row.message);
  const images = row.message.parts.filter(isImagePart);
  const documents = row.message.parts.filter(isDocumentPart);
  const chips = row.annotation.contextChips ?? [];
  const grouping = {
    withPrevious: row.groupedWithPrevious,
    withNext: row.groupedWithNext,
    continuesSteer: continuesSteer(row, session),
  };
  const steer = session.meta.steerStateOf(row.message);
  const hasBody = text.trim() !== "" || documents.length > 0 || chips.length > 0;
  const hasImages = images.length > 0;
  return (
    <Message align="end">
      <MessageContent className="@container items-end gap-1">
        {steer !== "none" && !grouping.continuesSteer && <SteerMark state={steer} />}
        {hasImages && (
          <div className="flex max-w-[80%] justify-end">
            <AuthorHeading>You</AuthorHeading>
            <ImageTiles
              images={images}
              cornerClassName={cn(
                grouping.withPrevious && "rounded-tr-md",
                (hasBody || grouping.withNext) && "rounded-br-md",
              )}
            />
          </div>
        )}
        {hasBody && (
          <Bubble variant="secondary" align="end">
            <BubbleContent
              className={cn(
                "rounded-2xl p-3",
                (hasImages || grouping.withPrevious) && "rounded-tr-md",
                grouping.withNext && "rounded-br-md",
              )}
            >
              {!hasImages && <AuthorHeading>You</AuthorHeading>}
              {chips.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-x-2.5 gap-y-1">
                  {chips.map((chip) => (
                    <ContextChipView key={`${chip.kind}-${chip.label}`} chip={chip} />
                  ))}
                </div>
              )}
              {documents.length > 0 && (
                <div className="mb-2 flex flex-col gap-1">
                  {documents.map((part) => (
                    <FileAttachment key={part.source.value} part={part} />
                  ))}
                </div>
              )}
              {text.trim() !== "" && <FoldableBody text={text} />}
            </BubbleContent>
          </Bubble>
        )}
        <MessageFooter className={cn("w-full max-w-[80%] gap-2 ps-0 pe-1 tabular-nums", revealOnHover)}>
          {row.message.createdAt && <Timestamp date={row.message.createdAt} />}
          <div className="flex items-center gap-0.5">
            <EditFromHere text={text} />
            {text !== "" && <CopyMessageButton text={text} />}
          </div>
        </MessageFooter>
      </MessageContent>
    </Message>
  );
}

/** B9: `AutomationMessageRow` of t3code. A Trigger sends a long runbook, so it folds to one line. */
export function AutomationRow({ row }: { row: PersonTimelineRow }) {
  const { meta } = useChatSession();
  const sender = useTriggerSender(row.annotation.automation);
  const text = textOf(row.message);
  const steer = meta.steerStateOf(row.message);
  return (
    <Message align="end">
      <Collapsible render={<MessageContent className="group/automation items-end gap-1" />}>
        {steer !== "none" && <SteerMark state={steer} />}
        <Bubble variant="secondary" align="end" className="group-data-[open]/automation:w-full">
          <BubbleContent className="w-full rounded-2xl p-0">
            <AuthorHeading>{sender.label}</AuthorHeading>
            <CollapsibleTrigger className="flex w-full min-w-0 cursor-pointer items-center gap-1.5 rounded-2xl px-3 py-2 text-start text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
              <RiCalendarScheduleLine aria-hidden className="size-4 shrink-0 text-muted-foreground" />
              <span className="shrink-0 text-muted-foreground">{sender.label}</span>
              <span className="min-w-0 flex-1 truncate">{firstLineOf(text)}</span>
              <RiArrowDownSLine
                aria-hidden
                className="size-3.5 shrink-0 text-muted-foreground transition-transform group-data-[open]/automation:rotate-180"
              />
            </CollapsibleTrigger>
            <CollapsibleContent className="max-h-96 overflow-auto px-3 pb-3">
              <p className="whitespace-pre-wrap">{text}</p>
            </CollapsibleContent>
          </BubbleContent>
        </Bubble>
        <MessageFooter
          className={cn(
            "hidden w-full max-w-[80%] gap-2 ps-0 pe-1 tabular-nums group-data-[open]/automation:flex",
            revealOnHover,
          )}
        >
          <Button
            size="xs"
            variant="link"
            className="h-auto px-0 text-muted-foreground"
            onClick={sender.open}
          >
            Open automation
          </Button>
          {row.message.createdAt && <Timestamp date={row.message.createdAt} />}
          <div className="flex items-center gap-0.5">
            <EditFromHere text={text} />
            <CopyMessageButton text={text} />
          </div>
        </MessageFooter>
      </Collapsible>
    </Message>
  );
}
