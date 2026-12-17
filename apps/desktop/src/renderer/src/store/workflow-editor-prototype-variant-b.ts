// PROTOTYPE — throwaway. The in-memory state of variant B ("Document") of the Workflow editor
// prototype (wayfinder ticket #1536): what the text column and the inspector show around the draft,
// which `useWorkflowEditor()` does not hold. Each atom is for one Workflow, by its id. No atom is
// kept alive. Delete this file with the other workflow-editor-prototype files.

import * as Atom from "effect/reactivity/Atom";

import type { FrontMatterPath } from "../components/workflow-editor-prototype-document";

/** The selection of the text field. A caret has the same start and end. */
export interface TextSelection {
  readonly start: number;
  readonly end: number;
}

/** The lines that the last write of a form control changed. The id starts the fade again. */
export interface WriteFlash {
  readonly id: number;
  /** Lines of the text, from 1. */
  readonly lines: ReadonlyArray<number>;
  /** The lines before which the write removed text, from 1. */
  readonly cuts: ReadonlyArray<number>;
}

export interface TextSnapshot {
  readonly text: string;
  readonly selection: TextSelection;
}

/** The earlier texts of the draft, for Undo and Redo in the text column. */
export interface TextHistory {
  readonly past: ReadonlyArray<TextSnapshot>;
  readonly future: ReadonlyArray<TextSnapshot>;
  /** The last change was a typed character, so the next typed character is the same step. */
  readonly typing: boolean;
}

export const noSelection: TextSelection = { start: 0, end: 0 };
export const noFlash: WriteFlash = { id: 0, lines: [], cuts: [] };
export const noHistory: TextHistory = { past: [], future: [], typing: false };

export const variantBAtoms = {
  selection: Atom.family((_workflowId: string) => Atom.make<TextSelection>(noSelection)),
  /** The caret offset at which a typed character opened the menu. A caret that moves closes it. */
  menuAt: Atom.family((_workflowId: string) => Atom.make<number | null>(null)),
  /** The row of the open menu that the person went to. `null`: the menu chooses the row. */
  menuIndex: Atom.family((_workflowId: string) => Atom.make<number | null>(null)),
  flash: Atom.family((_workflowId: string) => Atom.make<WriteFlash>(noFlash)),
  /** The setting of the form control that has the pointer or the focus. */
  markedPath: Atom.family((_workflowId: string) => Atom.make<FrontMatterPath | null>(null)),
  compareOpen: Atom.family((_workflowId: string) => Atom.make(false)),
  history: Atom.family((_workflowId: string) => Atom.make<TextHistory>(noHistory)),
};
