// PROTOTYPE — throwaway. The in-memory state of variant D of the Workflow editor, "Combined"
// (wayfinder ticket #1536): the view that the switch at the top selects. Delete this file with the
// other workflow-editor-prototype files.

import * as Atom from "effect/reactivity/Atom";

export type EditorView = "editor" | "text";

export const workflowEditorVariantDAtoms = {
  /** The view stays from one Workflow to the next, so a person can compare them in one view. */
  view: Atom.make<EditorView>("editor"),
};
