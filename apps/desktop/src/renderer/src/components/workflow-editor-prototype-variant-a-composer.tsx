// PROTOTYPE — throwaway. The composer of variant A of the Workflow editor (wayfinder ticket
// #1536): the instructions as a message to an agent, and the settings as chips in its footer. The
// surface is the card of the chat composer. Delete this file with the other
// workflow-editor-prototype files.

import { InputGroupTextarea } from "@cogwork/ui/components/input-group";
import { type ReactNode, useRef } from "react";

import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { AgentChips } from "./workflow-editor-prototype-variant-a-chips";
import { MessageChips, PlaceChips } from "./workflow-editor-prototype-variant-a-chips-place";
import {
  ComposerContext,
  useComposer,
  useMentionComposer,
} from "./workflow-editor-prototype-variant-a-composer-context";
import { MentionButton, MentionMenu } from "./workflow-editor-prototype-variant-a-mention-menu";
import { MoreChip } from "./workflow-editor-prototype-variant-a-more";
import { UsesRow } from "./workflow-editor-prototype-variant-a-uses";

const promptClassName = "min-h-44 px-4 pt-4 pb-3 text-sm leading-6 md:text-sm";

/**
 * `ComposerSurface` of the chat composer: a card, not an input group. `InputGroup` makes itself
 * grey while a control in it is disabled, and a chip can be disabled.
 */
function ComposerSurface({ children }: { children: ReactNode }) {
  return (
    <div
      data-workflow-composer-surface=""
      className="relative flex w-full min-w-0 flex-col rounded-2xl border border-foreground/8 bg-card shadow-[0_1px_2px_rgb(0_0_0/5%)] transition-colors focus-within:border-foreground/15"
    >
      {children}
    </div>
  );
}

function ComposerFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-0.5 px-2 pb-2">{children}</div>;
}

function RunComposerProvider({ children }: { children: ReactNode }) {
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const composer = useMentionComposer(promptRef);
  return <ComposerContext value={composer}>{children}</ComposerContext>;
}

/** The instructions, with the menu of `@` at the caret. */
function Instructions() {
  const { state } = useWorkflowEditor();
  const { actions, meta } = useComposer();
  return (
    <div className="relative">
      <InputGroupTextarea
        ref={meta.promptRef}
        aria-label="Instructions"
        placeholder="Tell the agent what to do"
        rows={7}
        className={promptClassName}
        value={state.body}
        onChange={(event) => actions.change(event.currentTarget)}
        onSelect={(event) => actions.select(event.currentTarget)}
        onKeyDown={actions.keyDown}
        onBlur={actions.blur}
      />
      <MentionMenu />
    </div>
  );
}

/** A Workflow that starts a Run: the instructions, what they use, and the settings of the agent. */
function RunComposer() {
  return (
    <RunComposerProvider>
      <ComposerSurface>
        <Instructions />
        <UsesRow />
        <ComposerFooter>
          <MentionButton />
          <AgentChips />
          <PlaceChips />
          <MoreChip />
        </ComposerFooter>
      </ComposerSurface>
    </RunComposerProvider>
  );
}

/**
 * A Workflow that sends a message to a chat thread: the body is the text of the message, and the
 * thread keeps its own Harness, model and Permission mode (WM-04).
 */
function MessageComposer() {
  const { state, actions } = useWorkflowEditor();
  return (
    <ComposerSurface>
      <InputGroupTextarea
        aria-label="Message"
        placeholder="Write the message"
        rows={7}
        className={promptClassName}
        value={state.body}
        onChange={(event) => actions.setBody(event.currentTarget.value)}
      />
      <ComposerFooter>
        <MessageChips />
      </ComposerFooter>
    </ComposerSurface>
  );
}

/** Open point 4: the form of the Workflow selects the composer. No control changes the form. */
export function WorkflowComposer() {
  const { meta } = useWorkflowEditor();
  if (meta.view === null) return null;
  if (meta.view.form === "message") return <MessageComposer />;
  return <RunComposer />;
}
