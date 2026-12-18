// PROTOTYPE — throwaway. The context of variant C of the Workflow editor, "Conversation": what the
// reading view and the conversation with the chat agent share (wayfinder ticket #1536). Delete this
// file with the other workflow-editor-prototype files.

import { createContext, use } from "react";

import type { AgentEntry, ConversationEntry } from "../store/workflow-editor-prototype-variant-c";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { WorkflowView } from "./workflow-editor-prototype-document-read";

export interface VariantCContextValue {
  readonly state: {
    readonly entries: ReadonlyArray<ConversationEntry>;
    /** The text in the composer. */
    readonly draft: string;
    /** The answer of the agent that arrives now, step by step. */
    readonly runningTurn: AgentEntry | null;
    /** The instructions show as a text field. */
    readonly instructionsEditing: boolean;
  };
  readonly actions: {
    readonly setDraft: (draft: string) => void;
    /** A message of the person. The agent answers in steps. */
    readonly send: (text: string) => void;
    /** The next step of the answer: the call of the `workflows` Tool, then the reply. */
    readonly advanceTurn: () => void;
    readonly setInstructionsEditing: (editing: boolean) => void;
  };
  readonly meta: {
    /** The Workflow has no save and no instructions: the chat agent writes the first text. */
    readonly isNew: boolean;
    /**
     * The revision before the change of the chat agent that the person did not keep or undo.
     * `null`: the page shows no change.
     */
    readonly previous: WorkflowView | null;
    readonly previousText: string | null;
    /** How many parts of the page the chat agent changed. */
    readonly changeCount: number;
    /** The requests that the conversation offers while it is empty. */
    readonly suggestions: ReadonlyArray<string>;
  };
}

export const VariantCContext = createContext<VariantCContextValue | null>(null);

export function useVariantC() {
  const value = use(VariantCContext);
  if (!value) throw new Error("useVariantC needs a VariantCProvider");
  return value;
}

/**
 * The view of the open Workflow, for a part of the page. The page renders its parts only when the
 * front matter parses, so a part does not test for a missing view.
 */
export function useWorkflowView() {
  const { meta } = useWorkflowEditor();
  if (meta.view === null) throw new Error("useWorkflowView needs a Workflow whose front matter parses");
  return meta.view;
}
