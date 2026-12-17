// PROTOTYPE — throwaway. The composer of variant A of the Workflow editor (wayfinder ticket
// #1536): the instructions as a message to an agent, and the settings as chips in its footer. The
// surface is the card of the chat composer. Delete this file with the other
// workflow-editor-prototype files.

import { InputGroupTextarea } from "@cogwork/ui/components/input-group";
import { cn } from "@cogwork/ui/lib/utils";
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
import { withoutEndLines } from "./workflow-editor-prototype-variant-a-prompt";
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
  const promptRef = useRef<HTMLElement>(null);
  const composer = useMentionComposer(promptRef);
  return <ComposerContext value={composer}>{children}</ComposerContext>;
}

function Placeholder({ children }: { children: string }) {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute top-4 left-4 text-sm leading-6 text-muted-foreground"
    >
      {children}
    </span>
  );
}

/**
 * The instructions, with a chip for each Cogwork Tool, Skill and MCP server, and the menu of `@`
 * at the caret. The field has no React children: the composer owns its text and its chips. The
 * `ref` function changes with the text, so React calls it again after each change of the
 * instructions, and the field then gets a text that it does not show: a choice in the menu, a
 * discard, or a change of the chat agent. What a person types is already in the field.
 */
function Instructions() {
  const { state } = useWorkflowEditor();
  const { actions } = useComposer();
  const text = withoutEndLines(state.body);
  return (
    <div className="relative">
      <div
        ref={(field) => actions.attach(field, text)}
        aria-label="Instructions"
        // Plain text only: a paste brings no format, and Enter makes a new line and no block.
        contentEditable="plaintext-only"
        spellCheck
        className={cn(promptClassName, "break-words whitespace-pre-wrap outline-none")}
      />
      {text === "" && <Placeholder>Tell the agent what to do</Placeholder>}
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
