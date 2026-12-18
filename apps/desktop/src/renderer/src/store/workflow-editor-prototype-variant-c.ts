// PROTOTYPE — throwaway. The in-memory state of variant C of the Workflow editor, "Conversation"
// (wayfinder ticket #1536): the scripted conversation with the chat agent for each Workflow, and
// what the reading view has open. Delete this file with the other workflow-editor-prototype files.

import * as Atom from "effect/reactivity/Atom";

export interface PersonEntry {
  readonly kind: "person";
  readonly id: string;
  readonly text: string;
}

/**
 * WM-70: one call of the `workflows` Tool. `create` is the first text of a Workflow that a person
 * made in the editor and that has no save.
 */
export type AgentCall =
  | { readonly kind: "create" | "replace"; readonly workflowName: string; readonly text: string }
  | { readonly kind: "turn"; readonly workflowName: string; readonly on: boolean };

/** `reading`: the agent reads. `calling`: the call of the Tool runs. `done`: the reply shows. */
export type AgentStep = "reading" | "calling" | "done";

export interface AgentEntry {
  readonly kind: "agent";
  readonly id: string;
  /** The line of work before the call, for example "Read the Workflow". */
  readonly work: string;
  /** `null`: the agent asks back, and changes nothing. */
  readonly call: AgentCall | null;
  readonly reply: string;
  readonly step: AgentStep;
  /** The revision before the call. `null` until the call runs, and for a call that is not a revision. */
  readonly fromRevision: number | null;
}

export type ConversationEntry = PersonEntry | AgentEntry;

export interface Conversation {
  readonly entries: ReadonlyArray<ConversationEntry>;
  readonly draft: string;
  /**
   * The highest revision that a call of this conversation wrote. A Workflow with a lower revision
   * is not the one that the conversation is about (the prototype started again), so the
   * conversation reads as empty.
   */
  readonly writtenRevision: number;
}

export const emptyConversation: Conversation = { entries: [], draft: "", writtenRevision: 0 };

/** The `@` menu of the instructions field. */
export interface MentionMenuState {
  /** The caret in the instructions. The menu reads the token before it. */
  readonly caret: number;
  /** The row that the person highlighted. `null`: the first row whose name starts with the letters. */
  readonly index: number | null;
  /** The start of the token that Escape closed. It stays closed until the token starts elsewhere. */
  readonly dismissedAt: number | null;
}

export const variantCAtoms = {
  /**
   * By the id of the Workflow. Kept alive, so a conversation stays when a person looks at a
   * different variant or a different Workflow.
   */
  conversations: Atom.keepAlive(Atom.make<Readonly<Record<string, Conversation>>>({})),
  /** The instructions show as a text field, by the id of the Workflow. */
  instructionsEditing: Atom.family((_workflowId: string) => Atom.make(false)),
  mentionMenu: Atom.family((_workflowId: string) =>
    Atom.make<MentionMenuState>({ caret: 0, index: null, dismissedAt: null }),
  ),
};
