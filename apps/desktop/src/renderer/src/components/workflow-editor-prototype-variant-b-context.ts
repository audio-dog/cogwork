// PROTOTYPE — throwaway. The context of variant B ("Document") of the Workflow editor prototype
// (wayfinder ticket #1536): what the text column, the inspector and the top bar share around the
// draft. Delete this file with the other workflow-editor-prototype files.

import { createContext, type RefObject, use } from "react";

import type { TextSelection, WriteFlash } from "../store/workflow-editor-prototype-variant-b";
import type { FrontMatterPath, FrontMatterValue } from "./workflow-editor-prototype-document";
import type { CompletionItem, OpenMenu } from "./workflow-editor-prototype-variant-b-completion";
import type { TextEdit } from "./workflow-editor-prototype-variant-b-edits";
import type { LineChanges, TextPosition } from "./workflow-editor-prototype-variant-b-lines";
import type { LineMark, Problem } from "./workflow-editor-prototype-variant-b-problems";

export interface DocumentEditorContextValue {
  readonly state: {
    readonly selection: TextSelection;
    /** The line and the column of the caret, from 1. */
    readonly position: TextPosition;
    /** The lines that the last write of a form control changed. */
    readonly flash: WriteFlash;
    /** The line of the setting whose form control has the pointer or the focus, from 1. */
    readonly markedLine: number | null;
    readonly menu: OpenMenu | null;
    readonly compareOpen: boolean;
  };
  readonly actions: {
    /** A write of a form control: `writeSetting` for the text, and the fade of the lines. */
    readonly setField: (path: FrontMatterPath, value: FrontMatterValue) => void;
    readonly removeField: (path: FrontMatterPath) => void;
    /** A write of a form control that changes more than one setting: the whole text. */
    readonly write: (text: string) => void;
    readonly requireServer: (name: string) => void;
    /** The form control of this setting has the pointer or the focus. `null`: no control has it. */
    readonly mark: (path: FrontMatterPath | null) => void;
    /** Scrolls the text to a line. */
    readonly showLine: (line: number) => void;
    /** Moves the caret to the start of a line, and gives the text the focus. */
    readonly goToLine: (line: number) => void;
    /** The person changed the text in the text field. */
    readonly type: (text: string, selection: TextSelection) => void;
    readonly select: (selection: TextSelection) => void;
    /** A key changed the text: Tab, Enter, or a choice of the menu. */
    readonly edit: (edit: TextEdit) => void;
    readonly undo: () => void;
    readonly redo: () => void;
    readonly moveInMenu: (delta: number) => void;
    readonly highlightInMenu: (index: number) => void;
    readonly pickFromMenu: (item: CompletionItem) => void;
    readonly closeMenu: () => void;
    readonly setCompareOpen: (open: boolean) => void;
  };
  readonly meta: {
    readonly textRef: RefObject<HTMLTextAreaElement | null>;
    readonly scrollRef: RefObject<HTMLDivElement | null>;
    readonly menuRef: RefObject<HTMLDivElement | null>;
    /** The refusal of the decode and the Diagnostics, the worst first. */
    readonly problems: ReadonlyArray<Problem>;
    /** The mark of each line that has a problem, by the line from 1. */
    readonly marks: ReadonlyMap<number, LineMark>;
    /** The lines that the chat agent changed. `null`: the last revision is not from the chat agent. */
    readonly agentChanges: LineChanges | null;
  };
}

export const DocumentEditorContext = createContext<DocumentEditorContextValue | null>(null);

export function useDocumentEditor() {
  const value = use(DocumentEditorContext);
  if (!value) throw new Error("useDocumentEditor needs a DocumentEditorProvider");
  return value;
}
