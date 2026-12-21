// PROTOTYPE — throwaway. The in-memory state of the Workflow editor prototype (wayfinder ticket
// #1536): the Workflows as the daemon holds them, and the drafts of the editor. No atom is kept
// alive, so the state starts again when a person leaves the prototype. Delete this file with the
// other workflow-editor-prototype files.

import * as Atom from "effect/reactivity/Atom";

import { type WorkflowFixture, workflowFixtures } from "../components/workflow-editor-prototype-data";
import type { Refusal } from "../components/workflow-editor-prototype-document-read";

export type EditorVariant = "A" | "B" | "C" | "D";

const editorVariants: ReadonlyArray<EditorVariant> = ["A", "B", "C", "D"];

/**
 * The variant that the search param of the route names. A value that is not a variant is D: the
 * variant that the maintainer made from the other three.
 */
export const editorVariantOf = (value: string | undefined): EditorVariant =>
  editorVariants.find((variant) => variant === value) ?? "D";

export interface NewerRevision {
  readonly revision: number;
  readonly text: string;
}

/** WM-70: what the Workflow was before the chat agent wrote its last revision. */
export interface AgentChange {
  /** Revision 0 with an empty text: the chat agent created the Workflow. */
  readonly previousRevision: number;
  readonly previousText: string;
}

/** A Workflow as the daemon holds it. Revision 0 is a new Workflow that has no save yet. */
export interface WorkflowRecord extends WorkflowFixture {
  /** WM-21: a revision that a different session saved after the editor read the Workflow. */
  readonly newer: NewerRevision | null;
  readonly agentChange: AgentChange | null;
}

/** The answer to the last save of a draft, until the person changes the draft. */
export type SaveOutcome =
  | { readonly kind: "refused"; readonly refusal: Refusal }
  | { readonly kind: "conflict" };

const recordOf = (fixture: WorkflowFixture): WorkflowRecord => ({
  ...fixture,
  newer: null,
  agentChange: null,
});

const workflowNumber = /^workflow-(\d+)$/;

/** The id of the next new Workflow. The id is not in the document (WM-20). */
export const nextWorkflowId = (records: ReadonlyArray<WorkflowRecord>) => {
  const numbers = records.map((record) => Number(workflowNumber.exec(record.id)?.[1] ?? 0));
  return `workflow-${Math.max(0, ...numbers) + 1}`;
};

export const workflowRecordsAtStart: ReadonlyArray<WorkflowRecord> = workflowFixtures.map(recordOf);

export const workflowEditorAtoms = {
  records: Atom.make(workflowRecordsAtStart),
  /** The text of each Workflow that has a change with no save, by the id of the Workflow. */
  drafts: Atom.make<Readonly<Record<string, string>>>({}),
  outcomes: Atom.make<Readonly<Record<string, SaveOutcome>>>({}),
  importOpen: Atom.make(false),
};
