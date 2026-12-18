// PROTOTYPE — throwaway. The provider of variant C of the Workflow editor, "Conversation": the
// scripted conversation with the chat agent for the open Workflow, and the revision that the page
// compares with (wayfinder ticket #1536). It is the only file of the variant that knows that the
// conversations are in atoms. Delete this file with the other workflow-editor-prototype files.

import { useAtom } from "@effect/atom-react";
import type { ReactNode } from "react";

import {
  type AgentEntry,
  type Conversation,
  type ConversationEntry,
  emptyConversation,
  variantCAtoms,
} from "../store/workflow-editor-prototype-variant-c";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { readWorkflow } from "./workflow-editor-prototype-document-read";
import { answerRequest } from "./workflow-editor-prototype-variant-c-agent";
import { changeCount } from "./workflow-editor-prototype-variant-c-changes";
import { VariantCContext, type VariantCContextValue } from "./workflow-editor-prototype-variant-c-context";
import { suggestionsFor } from "./workflow-editor-prototype-variant-c-suggestions";

const runningTurnOf = (entries: ReadonlyArray<ConversationEntry>) => {
  const last = entries.at(-1);
  return last?.kind === "agent" && last.step !== "done" ? last : null;
};

export function VariantCProvider({ children }: { children: ReactNode }) {
  const { state, actions, meta } = useWorkflowEditor();
  const [conversations, setConversations] = useAtom(variantCAtoms.conversations);
  const [instructionsEditing, setInstructionsEditing] = useAtom(
    variantCAtoms.instructionsEditing(state.workflowId),
  );

  const stored = conversations[state.workflowId] ?? emptyConversation;
  const conversation = state.revision < stored.writtenRevision ? emptyConversation : stored;
  const runningTurn = runningTurnOf(conversation.entries);
  const isNew = state.revision === 0 && state.body.trim() === "";
  const agentChange = state.agentChange?.previousRevision === 0 ? null : state.agentChange;
  const previous = agentChange === null ? null : readWorkflow(agentChange.previousText).view;

  const store = (next: Conversation) => setConversations({ ...conversations, [state.workflowId]: next });

  const storeTurn = (turn: AgentEntry, writtenRevision: number) =>
    store({
      entries: conversation.entries.map((entry) => (entry.id === turn.id ? turn : entry)),
      draft: conversation.draft,
      writtenRevision,
    });

  const send = (text: string) => {
    const request = text.trim();
    if (request === "" || runningTurn !== null) return;
    const answer = answerRequest(request, {
      text: state.savedText,
      view: meta.view,
      isNew,
      on: state.on,
      hasDraft: !isNew && state.text !== state.savedText,
      diagnostics: meta.diagnostics,
      workflows: meta.workflows,
      matchFields: meta.matchFields,
    });
    const count = conversation.entries.length;
    store({
      entries: [
        ...conversation.entries,
        { kind: "person", id: `${count}`, text: request },
        { kind: "agent", id: `${count + 1}`, step: "reading", fromRevision: null, ...answer },
      ],
      draft: "",
      writtenRevision: conversation.writtenRevision,
    });
  };

  const advanceTurn = () => {
    if (runningTurn === null) return;
    const { call } = runningTurn;
    if (runningTurn.step === "reading" && call !== null) {
      storeTurn({ ...runningTurn, step: "calling" }, conversation.writtenRevision);
      return;
    }
    if (call === null || call.kind === "turn") {
      if (call !== null) actions.setOn(call.on);
      storeTurn({ ...runningTurn, step: "done" }, conversation.writtenRevision);
      return;
    }
    // A Workflow that a person made in the editor is a record with revision 0, so the first text
    // of the agent goes through the replace of the editor too.
    actions.replaceFromAgent(state.workflowId, call.text);
    // The page shows the change of the chat agent, so the text field of the instructions closes.
    setInstructionsEditing(false);
    storeTurn({ ...runningTurn, step: "done", fromRevision: state.revision }, state.revision + 1);
  };

  const value: VariantCContextValue = {
    state: {
      entries: conversation.entries,
      draft: conversation.draft,
      runningTurn,
      instructionsEditing,
    },
    actions: {
      setDraft: (draft) =>
        store({ entries: conversation.entries, draft, writtenRevision: conversation.writtenRevision }),
      send,
      advanceTurn,
      setInstructionsEditing,
    },
    meta: {
      isNew,
      previous,
      previousText: previous === null ? null : (agentChange?.previousText ?? null),
      changeCount: previous === null || meta.view === null ? 0 : changeCount(previous, meta.view),
      suggestions: suggestionsFor({
        view: meta.view,
        isNew,
        diagnostics: meta.diagnostics,
        matchFields: meta.matchFields,
      }),
    },
  };

  return <VariantCContext value={value}>{children}</VariantCContext>;
}
