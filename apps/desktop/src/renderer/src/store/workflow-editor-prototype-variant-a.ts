// PROTOTYPE — throwaway. The in-memory state of variant A of the Workflow editor, "Composer"
// (wayfinder ticket #1536): the mention menu of the instructions, the control that a Diagnostic
// points at, and the lines that the last chip changed. Each value names its Workflow, because an
// atom does not start again with the key of the component. Delete this file with the other
// workflow-editor-prototype files.

import * as Atom from "effect/reactivity/Atom";

/** Where the mention menu opens, in the instructions field. */
export interface CaretAnchor {
  readonly left: number;
  /** The bottom of the line of the caret, from the top of the field. */
  readonly top: number;
  /** The top of the line of the caret, from the bottom of the field. */
  readonly bottom: number;
  /** The menu opens above the line: the window has no room for it below. */
  readonly above: boolean;
}

export interface MentionMenuState {
  readonly workflowId: string;
  /** The caret in the instructions. `null`: the person did not put the caret in the field yet. */
  readonly caret: number | null;
  /** The highlighted row of the open menu. */
  readonly index: number;
  /** The start of the `@` token whose menu Escape closed. It stays closed until the token changes. */
  readonly dismissed: number | null;
  readonly anchor: CaretAnchor | null;
}

export const noMentionMenu = (workflowId: string): MentionMenuState => ({
  workflowId,
  caret: null,
  index: 0,
  dismissed: null,
  anchor: null,
});

/** The control that the banner of a Diagnostic points at, as the key of its path. */
export interface MarkedControl {
  readonly workflowId: string;
  readonly path: string;
  /** A new mark of the same control has a new stamp, so its time starts again. */
  readonly stamp: number;
}

/** The lines of the document that the last chip wrote, from 1, with the last one. */
export interface ChangedLines {
  readonly workflowId: string;
  readonly first: number;
  readonly last: number;
  readonly stamp: number;
}

export const workflowEditorVariantAAtoms = {
  mentionMenu: Atom.make<MentionMenuState>(noMentionMenu("")),
  marked: Atom.make<MarkedControl | null>(null),
  changed: Atom.make<ChangedLines | null>(null),
  /** "Show the text" stays open from one Workflow to the next, so a person can compare them. */
  textOpen: Atom.make(false),
};
