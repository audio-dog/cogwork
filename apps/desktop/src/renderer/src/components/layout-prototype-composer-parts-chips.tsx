// PROTOTYPE — throwaway. The context and citation chips of the composer of an open thread of the chat home layout prototype (wayfinder ticket #1535), after t3code `ContextChip.tsx`, `AssistantCitationChip.tsx` and `AssistantCitationCommentEditor.tsx`.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@cogwork/ui/components/popover";
import { cn } from "@cogwork/ui/lib/utils";
import {
  RiCloseLine,
  RiDoubleQuotesL,
  RiFileLine,
  RiGitPullRequestLine,
  RiPencilLine,
  RiQuestionAnswerLine,
  RiSparkling2Line,
} from "@remixicon/react";
import { useRef } from "react";

import type { Citation, ComposerContext } from "../store/layout-prototype-chat";
import { useChatSession } from "./layout-prototype-chat-context";
import { useComposerSubmit } from "./layout-prototype-composer-parts-submit";
import { useComposerUi } from "./layout-prototype-composer-ui";

const chipClassName =
  "inline-flex max-w-full items-center gap-[0.2em] rounded-sm font-medium leading-[normal] [&_svg]:size-[1em] [&_svg]:shrink-0";
const chipActionClassName =
  "ml-[0.17em] inline-flex size-[1em] shrink-0 cursor-pointer items-center justify-center rounded-sm text-current transition-colors hover:bg-foreground/15 focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset [&_svg]:size-[0.85em]";

function ContextIcon({ kind }: { kind: ComposerContext["kind"] }) {
  if (kind === "thread") return <RiQuestionAnswerLine aria-hidden />;
  if (kind === "skill") return <RiSparkling2Line aria-hidden />;
  if (kind === "pull-request") return <RiGitPullRequestLine aria-hidden />;
  return <RiFileLine aria-hidden />;
}

/** CO-06, CO-12: a thread, file, skill or pull request that rides along with the next message. */
function ContextChip({ context }: { context: ComposerContext }) {
  const { actions } = useChatSession();
  return (
    <span
      data-context-chip={context.kind}
      className={cn(
        chipClassName,
        context.kind === "file" && "text-foreground",
        context.kind === "thread" && "text-info-foreground",
        context.kind === "skill" && "text-success-foreground",
        context.kind === "pull-request" && "text-warning-foreground",
      )}
    >
      <ContextIcon kind={context.kind} />
      <span className="max-w-[16em] min-w-0 truncate">{context.label}</span>
      <button
        type="button"
        className={chipActionClassName}
        aria-label={`Remove ${context.label}`}
        onClick={() => actions.removeContext(context.id)}
      >
        <RiCloseLine />
      </button>
    </span>
  );
}

/** `AssistantCitationCommentEditor`: Enter saves, Mod-Enter saves and sends, Escape cancels. */
function CitationCommentEditor({ citation }: { citation: Citation }) {
  const { actions } = useChatSession();
  const ui = useComposerUi();
  const submit = useComposerSubmit();
  const commentRef = useRef<HTMLTextAreaElement>(null);
  function save() {
    actions.updateCitation(citation.id, commentRef.current?.value.trim() ?? "");
    ui.setCitationEditing(null);
  }
  return (
    <div data-citation-comment-editor="">
      <textarea
        ref={commentRef}
        aria-label="Comment on selected text"
        placeholder="Add an optional comment..."
        rows={2}
        defaultValue={citation.comment ?? ""}
        className="block field-sizing-content max-h-40 min-h-16 w-full resize-none bg-transparent px-1 py-1.5 text-sm outline-none placeholder:text-muted-foreground"
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            event.preventDefault();
            ui.setCitationEditing(null);
            return;
          }
          if (event.key !== "Enter" || event.shiftKey || event.altKey || event.nativeEvent.isComposing)
            return;
          event.preventDefault();
          save();
          if (event.metaKey || event.ctrlKey) submit(false);
        }}
      />
      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
        <Button
          size="xs"
          variant="outline"
          tabIndex={-1}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => ui.setCitationEditing(null)}
        >
          Cancel
        </Button>
        <Button size="xs" onPointerDown={(event) => event.preventDefault()} onClick={save}>
          Save
        </Button>
      </div>
    </div>
  );
}

/** CO-13: a quote of a reply, with an optional comment. */
function CitationChip({ citation }: { citation: Citation }) {
  const { actions } = useChatSession();
  const ui = useComposerUi();
  const commentLabel = citation.comment ? "Edit citation comment" : "Add comment to citation";
  return (
    <span data-assistant-citation-chip="" className={cn(chipClassName, "text-foreground/80")}>
      <RiDoubleQuotesL aria-hidden />
      <span className="max-w-[16em] min-w-0 truncate">{citation.text}</span>
      <Popover
        open={ui.citationEditing === citation.id}
        onOpenChange={(open) => ui.setCitationEditing(open ? citation.id : null)}
      >
        <PopoverTrigger aria-label={commentLabel} className={chipActionClassName}>
          <RiPencilLine aria-hidden />
        </PopoverTrigger>
        <PopoverContent side="top" align="end" aria-label="Edit citation comment" className="w-80 p-2">
          <CitationCommentEditor citation={citation} />
        </PopoverContent>
      </Popover>
      <button
        type="button"
        className={chipActionClassName}
        aria-label="Remove citation"
        onClick={() => actions.removeCitation(citation.id)}
      >
        <RiCloseLine />
      </button>
    </span>
  );
}

/** The chips of the draft. t3code writes them inline in its rich prompt; this prompt is plain text. */
export function ComposerChips() {
  const { state } = useChatSession();
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {state.citations.map((citation) => (
        <CitationChip key={citation.id} citation={citation} />
      ))}
      {state.contexts.map((context) => (
        <ContextChip key={context.id} context={context} />
      ))}
    </div>
  );
}
