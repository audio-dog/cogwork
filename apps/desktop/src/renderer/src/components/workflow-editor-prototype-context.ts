// PROTOTYPE — throwaway. The context of the Workflow editor prototype (wayfinder ticket #1536):
// what each variant of the editor, the list, the import page and the chat thread read and call.
// Delete this file with the other workflow-editor-prototype files.

import { createContext, use } from "react";

import type { AgentChange, EditorVariant, NewerRevision } from "../store/workflow-editor-prototype";
import {
  harnesses,
  permissionModes,
  triggerCatalog,
  triggerGroups,
  type WorkflowForm,
} from "./workflow-editor-prototype-catalog";
import { mcpServers, mentionGroups, messageThreads, projectNames } from "./workflow-editor-prototype-data";
import type { FrontMatterPath, FrontMatterValue } from "./workflow-editor-prototype-document";
import type { Diagnostic, MatchField, Requirement } from "./workflow-editor-prototype-document-check";
import type { Refusal, WorkflowReading, WorkflowView } from "./workflow-editor-prototype-document-read";

export type SaveState =
  | { readonly kind: "saved" }
  | { readonly kind: "unsaved" }
  /** The last save did not decode. The next change of the draft makes it `unsaved`. */
  | { readonly kind: "refused"; readonly refusal: Refusal }
  /** WM-21: the daemon has a newer revision. `reloadNewest` takes it and drops the draft. */
  | { readonly kind: "conflict"; readonly newest: NewerRevision };

/** One Workflow as the daemon holds it, for the list and for the `workflows` Tool. */
export interface WorkflowSummary {
  readonly id: string;
  readonly name: string;
  readonly form: WorkflowForm;
  /** The sentence of the first Trigger. */
  readonly sentence: string;
  readonly triggerCount: number;
  readonly on: boolean;
  /** A Diagnostic stops the Workflow. */
  readonly stopped: boolean;
  readonly lastRun: string | null;
  readonly revision: number;
  /** The saved text. */
  readonly text: string;
  readonly changedByAgent: boolean;
}

export const workflowEditorCatalogs = {
  triggers: triggerCatalog,
  triggerGroups,
  mentionGroups,
  servers: mcpServers,
  harnesses,
  permissionModes,
  projects: projectNames,
  threads: messageThreads,
};

export interface WorkflowEditorContextValue {
  readonly state: {
    readonly variant: EditorVariant;
    /** The id of the open Workflow. Empty when the prototype has no Workflow. */
    readonly workflowId: string;
    /** The draft: the whole text, with the changes that have no save. */
    readonly text: string;
    readonly savedText: string;
    /** The instructions of the draft, to bind to a text field. `setBody` writes them. */
    readonly body: string;
    readonly revision: number;
    readonly on: boolean;
    readonly lastRun: string | null;
    readonly save: SaveState;
    readonly importOpen: boolean;
    /** The last revision is from the chat agent, and the person did not accept or undo it. */
    readonly agentChange: AgentChange | null;
  };
  readonly actions: {
    /** Opens the Definitions tab with this Workflow. */
    readonly openWorkflow: (id: string) => void;
    readonly openWorkflowNamed: (name: string) => void;
    readonly setVariant: (variant: EditorVariant) => void;
    readonly setText: (text: string) => void;
    readonly setField: (path: FrontMatterPath, value: FrontMatterValue) => void;
    readonly removeField: (path: FrontMatterPath) => void;
    readonly setBody: (body: string) => void;
    /** Adds an MCP server to `requires`, when the list does not have it. */
    readonly requireServer: (name: string) => void;
    readonly save: () => void;
    readonly discard: () => void;
    /** On / off is not in the document. With no id: the open Workflow. */
    readonly setOn: (on: boolean, id?: string) => void;
    readonly createWorkflow: (form: WorkflowForm) => void;
    readonly deleteWorkflow: (id: string) => void;
    readonly openImport: () => void;
    readonly closeImport: () => void;
    /** A new Workflow from the text of a file: off, and open in the editor. */
    readonly importWorkflow: (text: string) => void;
    /** WM-70 `create`: returns the id. The Workflow is off, and the person stays where they are. */
    readonly createFromAgent: (text: string) => string;
    /** WM-70 `replace`: a new revision that the chat agent wrote. It drops a draft of the person. */
    readonly replaceFromAgent: (id: string, text: string) => void;
    /** A new revision with the text before the agent. A Workflow that the agent created goes. */
    readonly undoAgentChange: (id?: string) => void;
    readonly acceptAgentChange: (id?: string) => void;
    /** For the prototype bar: a different session saves a revision, so the next save is a conflict. */
    readonly simulateNewerRevision: () => void;
    /** For the prototype bar: the chat agent replaces the open Workflow. */
    readonly simulateAgentChange: () => void;
    readonly reloadNewest: () => void;
  };
  readonly meta: {
    /** The decode of the draft. */
    readonly reading: WorkflowReading;
    /** The view of the draft. `null`: the front matter does not parse, so only the text shows. */
    readonly view: WorkflowView | null;
    readonly diagnostics: ReadonlyArray<Diagnostic>;
    readonly requirements: ReadonlyArray<Requirement>;
    readonly workflows: ReadonlyArray<WorkflowSummary>;
    /** The fields that a match on a Run of this Workflow can read. */
    readonly matchFields: (workflowName: string) => ReadonlyArray<MatchField>;
    readonly catalogs: typeof workflowEditorCatalogs;
  };
}

export const WorkflowEditorContext = createContext<WorkflowEditorContextValue | null>(null);

export function useWorkflowEditor() {
  const value = use(WorkflowEditorContext);
  if (!value) throw new Error("useWorkflowEditor needs a WorkflowEditorProvider");
  return value;
}
