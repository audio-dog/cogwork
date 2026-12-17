// PROTOTYPE — throwaway. The hook of variant D of the Workflow editor (wayfinder ticket #1536): the
// view that the switch at the top selects. The components import this file, not `effect`. Delete
// this file with the other workflow-editor-prototype files.

import { useAtom } from "@effect/atom-react";

import { workflowEditorVariantDAtoms as atoms } from "../store/workflow-editor-prototype-variant-d";

export function useEditorView() {
  const [view, setView] = useAtom(atoms.view);
  return { view, setView };
}
