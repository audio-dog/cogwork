// PROTOTYPE — throwaway. The in-memory state of the review page of an import of the Workflow editor
// prototype (wayfinder ticket #1536): the text that the person chose, and what the person decided
// about it before the Workflow exists. No atom is kept alive. Delete this file with the other
// workflow-editor-prototype files.

import * as Atom from "effect/reactivity/Atom";

export const workflowImportAtoms = {
  /** The text of the first step: a file, a paste, or a sample. */
  text: Atom.make(""),
  /** The name of the file that the text is from. `null`: the person pasted the text. */
  fileName: Atom.make<string | null>(null),
  /** The second step shows: the review of the text. */
  reviewing: Atom.make(false),
  /** A file is over the drop area. */
  dragging: Atom.make(false),
  /** The name of the copy, when a Workflow has the name of the file. `null`: the name that the page gives. */
  copyName: Atom.make<string | null>(null),
  /** The Project of this machine that a Project of the file becomes, by the name in the file. */
  projectMap: Atom.make<Readonly<Record<string, string>>>({}),
};
