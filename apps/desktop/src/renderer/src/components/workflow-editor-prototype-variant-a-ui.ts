// PROTOTYPE — throwaway. The hooks of variant A of the Workflow editor (wayfinder ticket #1536):
// the writes of a chip, the Diagnostics of a control, and the mark that the banner of a Diagnostic
// puts on a control. The components import this file, not `effect`. Delete this file with the
// other workflow-editor-prototype files.

import { useAtom, useAtomSet, useAtomValue } from "@effect/atom-react";
import * as Option from "effect/Option";

import {
  type ChangedLines,
  workflowEditorVariantAAtoms as atoms,
} from "../store/workflow-editor-prototype-variant-a";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import {
  type FrontMatterPath,
  type FrontMatterValue,
  removeFrontMatter,
  writeFrontMatter,
} from "./workflow-editor-prototype-document";

/** The name of a control in the DOM and in the atoms: the path into the front matter. */
export const pathKey = (path: FrontMatterPath) => path.join(".");

export type SettingEdit =
  | { readonly path: FrontMatterPath; readonly value: FrontMatterValue }
  | { readonly path: FrontMatterPath; readonly remove: true };

const edited = (text: string, edit: SettingEdit) =>
  "remove" in edit ? removeFrontMatter(text, edit.path) : writeFrontMatter(text, edit.path, edit.value);

const firstDifference = (lines: ReadonlyArray<string>, others: ReadonlyArray<string>) => {
  const index = lines.findIndex((line, position) => line !== others[position]);
  return index === -1 ? lines.length : index;
};

interface TextChange {
  readonly workflowId: string;
  readonly before: string;
  readonly after: string;
}

/** The lines of `after` that `before` does not have. A change that only deletes lines marks none. */
const changedLinesOf = (change: TextChange, stamp: number): ChangedLines | null => {
  const before = change.before.split("\n");
  const after = change.after.split("\n");
  const head = firstDifference(after, before);
  const tail = firstDifference(after.slice(head).toReversed(), before.slice(head).toReversed());
  const last = after.length - tail;
  return last <= head ? null : { workflowId: change.workflowId, first: head + 1, last, stamp: stamp + 1 };
};

/** Records the lines that a write to the front matter changed, for "Show the text". */
export function useChangeRecord() {
  const { state } = useWorkflowEditor();
  const setChanged = useAtomSet(atoms.changed);
  return (before: string, after: string) =>
    setChanged((previous) =>
      changedLinesOf({ workflowId: state.workflowId, before, after }, previous?.stamp ?? 0),
    );
}

/**
 * The writes of a chip. One value goes through `setField` and `removeField` of the editor. The
 * actions of the editor each start from the text of the last render, so two of them in one event
 * keep only the second: a chip that changes two fields sends them as one text, with `apply`.
 */
export function useSettingWrites() {
  const { state, actions } = useWorkflowEditor();
  const record = useChangeRecord();
  return {
    set: (path: FrontMatterPath, value: FrontMatterValue) => {
      record(state.text, writeFrontMatter(state.text, path, value));
      actions.setField(path, value);
    },
    remove: (path: FrontMatterPath) => {
      record(state.text, removeFrontMatter(state.text, path));
      actions.removeField(path);
    },
    apply: (edits: ReadonlyArray<SettingEdit>) => {
      const next = edits.reduce(edited, state.text);
      record(state.text, next);
      actions.setText(next);
    },
  };
}

/** The Diagnostics whose path is this control. */
export function useDiagnosticsAt(path: FrontMatterPath) {
  const { meta } = useWorkflowEditor();
  const key = pathKey(path);
  return meta.diagnostics.filter((diagnostic) => pathKey(diagnostic.path) === key);
}

/** The attributes of a control that a Diagnostic can point at. Spread them on its element. */
export function useMarkTarget(path: FrontMatterPath) {
  const { state } = useWorkflowEditor();
  const marked = useAtomValue(atoms.marked);
  const key = pathKey(path);
  const isMarked = marked?.workflowId === state.workflowId && marked.path === key;
  return { "data-wfa-path": key, "data-marked": isMarked ? true : undefined };
}

interface PathTarget {
  readonly key: string;
  readonly element: Element;
}

/** The control of a path, or of the nearest part of the path that has a control. */
const nearestTarget = (path: FrontMatterPath): Option.Option<PathTarget> => {
  if (path.length === 0) return Option.none();
  const key = pathKey(path);
  const element = document.querySelector(`[data-wfa-path="${CSS.escape(key)}"]`);
  return element === null ? nearestTarget(path.slice(0, -1)) : Option.some({ key, element });
};

/** Scrolls to the control of a path, and marks it for a moment. */
export function useShowPath() {
  const { state } = useWorkflowEditor();
  const setMarked = useAtomSet(atoms.marked);
  return (path: FrontMatterPath) => {
    const target = nearestTarget(path);
    if (Option.isNone(target)) return;
    target.value.element.scrollIntoView({ block: "center", behavior: "smooth" });
    setMarked((previous) => ({
      workflowId: state.workflowId,
      path: target.value.key,
      stamp: (previous?.stamp ?? 0) + 1,
    }));
  };
}

/** What variant A shows around the document: the marks, and if the text is open. */
export function useVariantAUi() {
  const { state } = useWorkflowEditor();
  const [storedMarked, setMarked] = useAtom(atoms.marked);
  const [storedChanged, setChanged] = useAtom(atoms.changed);
  const [textOpen, setTextOpen] = useAtom(atoms.textOpen);
  return {
    marked: storedMarked?.workflowId === state.workflowId ? storedMarked : null,
    changed: storedChanged?.workflowId === state.workflowId ? storedChanged : null,
    textOpen,
    setTextOpen,
    clearMarked: () => setMarked(null),
    clearChanged: () => setChanged(null),
  };
}
