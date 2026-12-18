// PROTOTYPE — throwaway. The queued message rows and their actions of the chat home layout prototype (wayfinder ticket #1535), after t3code `QueuedRunsControl.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Kbd } from "@cogwork/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiArrowUpLine, RiCloseLine, RiPencilLine } from "@remixicon/react";

import { useChatSession } from "./layout-prototype-chat-context";

/** `QueuedRunsControl`: the first rows show, and the rest fold behind "Show all". */
export const queueVisibleRows = 3;

export const pluralQueuedMessages = (count: number) => `${count} queued message${count === 1 ? "" : "s"}`;

export interface QueueRow {
  readonly id: string;
  readonly text: string;
  readonly editing: boolean;
}

/** Puts the caret at the end of the prompt after a queued message moves into it. */
export function focusPromptEnd() {
  requestAnimationFrame(() => {
    const prompt = document.querySelector<HTMLTextAreaElement>("[data-composer-prompt]");
    prompt?.focus();
    prompt?.setSelectionRange(prompt.value.length, prompt.value.length);
  });
}

export function QueuedRowActions({ row, first, last }: { row: QueueRow; first: boolean; last: boolean }) {
  const { state, actions } = useChatSession();
  if (row.editing) {
    return (
      <>
        <span className="px-1 text-foreground">Editing in the composer</span>
        <Button
          size="xs"
          variant="ghost"
          aria-label="Cancel editing queued message"
          onClick={actions.cancelQueuedEdit}
        >
          Cancel
        </Button>
      </>
    );
  }
  return (
    <>
      <Tooltip>
        <TooltipTrigger render={<span className="flex shrink-0" />}>
          <Button
            size="xs"
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => actions.sendQueuedNow(row.id)}
          >
            <RiArrowUpLine data-icon="inline-start" />
            Send now
            {first && (
              <span aria-hidden className="inline-flex gap-1">
                <Kbd>⌘</Kbd>
                <Kbd>⇧</Kbd>
                <Kbd>↵</Kbd>
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          {first ? "Send into the current turn (⌘⇧↵)" : "Send into the current turn"}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger render={<span className="flex shrink-0" />}>
          <Button
            size="icon-xs"
            variant="ghost"
            className="text-muted-foreground"
            aria-label="Edit queued message"
            disabled={state.queuedEdit !== null}
            onClick={() => {
              actions.editQueued(row.id);
              focusPromptEnd();
            }}
          >
            <RiPencilLine />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          {last ? "Edit in the composer (⌥↑)" : "Edit in the composer"}
        </TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              size="icon-xs"
              variant="ghost"
              className="text-muted-foreground"
              aria-label="Remove queued message"
              onClick={() => actions.removeQueued(row.id)}
            />
          }
        >
          <RiCloseLine />
        </TooltipTrigger>
        <TooltipContent side="top">Remove from queue</TooltipContent>
      </Tooltip>
    </>
  );
}
