// PROTOTYPE — throwaway. The toolbar of a selection in a reply of the agent of the chat home layout
// prototype (wayfinder ticket #1535), after `AssistantSelectionToolbar.tsx` of t3code.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtomSet } from "@effect/atom-react";
import { RiDoubleQuotesL, RiQuestionAnswerLine } from "@remixicon/react";
import { createPortal } from "react-dom";

import { type ReplySelection, replySelectionAtom } from "../store/layout-prototype-messages";
import { useChatSession } from "./layout-prototype-chat-context";
import { usePrototype } from "./layout-prototype-context";

/** C5: `AssistantSelectionToolbar` of t3code, without "Read from here". */
export function SelectionToolbar({ selection }: { selection: ReplySelection }) {
  const { actions } = useChatSession();
  const prototype = usePrototype();
  const setSelection = useAtomSet(replySelectionAtom);
  function dismiss() {
    setSelection(null);
  }
  function finish() {
    window.getSelection()?.removeAllRanges();
    dismiss();
  }
  function cite() {
    actions.cite({ messageId: selection.messageId, text: selection.text });
    finish();
  }
  function askInSideChat() {
    prototype.actions.showPanelTab("linked");
    finish();
  }
  function followPage(toolbar: HTMLDivElement | null) {
    if (!toolbar) return;
    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && toolbar?.contains(event.target)) return;
      dismiss();
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.isComposing) dismiss();
    }
    document.addEventListener("pointerdown", onPointerDown, true);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("scroll", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("scroll", dismiss, true);
    };
  }
  return createPortal(
    <div
      ref={followPage}
      role="toolbar"
      aria-label="Selection actions"
      className={cn(
        "fixed z-50 flex flex-wrap gap-0.5 rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg",
        !selection.below && "-translate-y-full",
      )}
      style={{ left: selection.left, top: selection.top }}
      onPointerDown={(event) => event.preventDefault()}
    >
      <Button type="button" size="sm" variant="ghost" aria-label="Cite selection in composer" onClick={cite}>
        <RiDoubleQuotesL data-icon="inline-start" />
        Cite
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={askInSideChat}>
        <RiQuestionAnswerLine data-icon="inline-start" />
        Ask in side chat
      </Button>
    </div>,
    document.body,
  );
}
