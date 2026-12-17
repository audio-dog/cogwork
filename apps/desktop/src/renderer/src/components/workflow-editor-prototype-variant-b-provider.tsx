// PROTOTYPE — throwaway. The provider of variant B ("Document") of the Workflow editor prototype
// (wayfinder ticket #1536). It is the only file of the variant that knows that its state is in
// atoms, and that the caret and the scroll are in the DOM. Delete this file with the other
// workflow-editor-prototype files.

import { useAtom } from "@effect/atom-react";
import { type ReactNode, useRef } from "react";

import { type TextSnapshot, variantBAtoms } from "../store/workflow-editor-prototype-variant-b";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { removeFrontMatter, writeFrontMatter } from "./workflow-editor-prototype-document";
import { type CompletionItem, openMenuOf } from "./workflow-editor-prototype-variant-b-completion";
import {
  DocumentEditorContext,
  type DocumentEditorContextValue,
} from "./workflow-editor-prototype-variant-b-context";
import { replaceRange, type TextEdit } from "./workflow-editor-prototype-variant-b-edits";
import { lineChangesBetween, offsetOfLine, positionOf } from "./workflow-editor-prototype-variant-b-lines";
import { lineMarksOf, lineOfSetting, problemsOf } from "./workflow-editor-prototype-variant-b-problems";
import { writeSetting } from "./workflow-editor-prototype-variant-b-setting";

const historyLimit = 200;

/** One typed or deleted character that is not a space: the next one is the same step of Undo. */
const isTypedCharacter = (before: string, after: string, caret: number) =>
  Math.abs(after.length - before.length) === 1 &&
  !(after.length > before.length && /\s/.test(after.charAt(caret - 1)));

/** The earlier texts of the draft. The text field loses its own Undo when a form control writes. */
function useTextHistory(workflowId: string, current: TextSnapshot) {
  const [history, setHistory] = useAtom(variantBAtoms.history(workflowId));
  return {
    remember: (typing: boolean) => {
      if (typing && history.typing) return;
      setHistory({ past: [...history.past, current].slice(-historyLimit), future: [], typing });
    },
    endStep: () => {
      if (history.typing) setHistory({ past: history.past, future: history.future, typing: false });
    },
    back: () => {
      const snapshot = history.past.at(-1);
      if (snapshot === undefined) return undefined;
      setHistory({ past: history.past.slice(0, -1), future: [...history.future, current], typing: false });
      return snapshot;
    },
    forward: () => {
      const snapshot = history.future.at(-1);
      if (snapshot === undefined) return undefined;
      setHistory({ past: [...history.past, current], future: history.future.slice(0, -1), typing: false });
      return snapshot;
    },
  };
}

/** The caret and the scroll of the text column, which are in the DOM. */
function useTextField() {
  const textRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  return {
    textRef,
    scrollRef,
    menuRef,
    scrollToMenuRow: () =>
      requestAnimationFrame(() =>
        menuRef.current?.querySelector("[data-highlighted]")?.scrollIntoView({ block: "nearest" }),
      ),
    /**
     * Puts a text and its selection into the text field now, before the render. React sets the
     * value of a text field only when it is different, so the render keeps this selection. A
     * selection that waits for the next frame loses a key that the person presses before it.
     */
    show: (snapshot: TextSnapshot) => {
      const node = textRef.current;
      if (node === null) return;
      node.focus({ preventScroll: true });
      node.value = snapshot.text;
      node.setSelectionRange(snapshot.selection.start, snapshot.selection.end);
    },
    scrollToLine: (line: number, options: ScrollIntoViewOptions) =>
      requestAnimationFrame(() =>
        scrollRef.current?.querySelector(`[data-line="${line}"]`)?.scrollIntoView(options),
      ),
  };
}

export function DocumentEditorProvider({ children }: { children: ReactNode }) {
  const { state, actions, meta } = useWorkflowEditor();
  const id = state.workflowId;
  const [selection, setSelection] = useAtom(variantBAtoms.selection(id));
  const [menuAt, setMenuAt] = useAtom(variantBAtoms.menuAt(id));
  const [menuIndex, setMenuIndex] = useAtom(variantBAtoms.menuIndex(id));
  const [flash, setFlash] = useAtom(variantBAtoms.flash(id));
  const [markedPath, setMarkedPath] = useAtom(variantBAtoms.markedPath(id));
  const [compareOpen, setCompareOpen] = useAtom(variantBAtoms.compareOpen(id));
  const history = useTextHistory(id, { text: state.text, selection });
  const field = useTextField();

  const menuIsArmed = selection.start === selection.end && menuAt === selection.start;
  const menu = menuIsArmed
    ? openMenuOf({ text: state.text, caret: selection.start, index: menuIndex }, meta)
    : null;
  const problems = problemsOf(state.text, meta.reading, meta.diagnostics);
  const requires = meta.view?.requires ?? [];

  const flashLines = (before: string, after: string) => {
    const changes = lineChangesBetween(before, after);
    const lines = Array.from(changes.changed.keys());
    setFlash({ id: flash.id + 1, lines, cuts: changes.cuts });
    return lines[0] ?? changes.cuts[0];
  };

  /** A form control wrote the text: the lines fade, and the text scrolls to the first one. */
  const noteWrite = (next: string) => {
    history.remember(false);
    const first = flashLines(state.text, next);
    if (first !== undefined) field.scrollToLine(first, { block: "nearest", behavior: "smooth" });
  };

  const showText = (snapshot: TextSnapshot) => {
    setSelection(snapshot.selection);
    setMenuAt(null);
    field.show(snapshot);
    actions.setText(snapshot.text);
    field.scrollToLine(positionOf(snapshot.text, snapshot.selection.end).line, { block: "nearest" });
  };

  const edit = (next: TextEdit) => {
    history.remember(false);
    showText(next);
  };

  const restore = (snapshot: TextSnapshot | undefined) => {
    if (snapshot === undefined) return;
    // The lines of the last form write are not the same lines in an earlier text.
    setFlash({ id: flash.id, lines: [], cuts: [] });
    showText(snapshot);
  };

  const write = (next: string) => {
    if (next === state.text) return;
    noteWrite(next);
    actions.setText(next);
  };

  const pickFromMenu = (item: CompletionItem) => {
    if (menu === null) return;
    const inserted = replaceRange(state.text, menu.trigger, item.insert);
    const caret = menu.trigger.start + item.insert.length;
    // `actions.requireServer` reads the text of this render, which does not have the mention yet.
    // The two writes go as one text.
    const { server } = item;
    const next =
      server !== null && !requires.includes(server)
        ? writeFrontMatter(inserted, ["requires"], [...requires, server])
        : inserted;
    const moved = caret + next.length - inserted.length;
    if (next !== inserted) flashLines(inserted, next);
    edit({ text: next, selection: { start: moved, end: moved } });
  };

  const value: DocumentEditorContextValue = {
    state: {
      selection,
      position: positionOf(state.text, selection.end),
      flash,
      markedLine: markedPath === null ? null : lineOfSetting(state.text, markedPath),
      menu,
      compareOpen,
    },
    actions: {
      setField: (path, value) => write(writeSetting(state.text, path, value)),
      removeField: (path) => {
        const next = removeFrontMatter(state.text, path);
        if (next === state.text) return;
        noteWrite(next);
        actions.removeField(path);
      },
      write,
      requireServer: (name) => {
        if (requires.includes(name)) return;
        noteWrite(writeFrontMatter(state.text, ["requires"], [...requires, name]));
        actions.requireServer(name);
      },
      mark: setMarkedPath,
      showLine: (line) => {
        setFlash({ id: flash.id + 1, lines: [line], cuts: [] });
        field.scrollToLine(line, { block: "center", behavior: "smooth" });
      },
      goToLine: (line) => {
        const offset = offsetOfLine(state.text, line);
        setSelection({ start: offset, end: offset });
        setMenuAt(null);
        field.show({ text: state.text, selection: { start: offset, end: offset } });
        field.scrollToLine(line, { block: "center", behavior: "smooth" });
      },
      type: (text, next) => {
        history.remember(isTypedCharacter(state.text, text, next.start));
        setSelection(next);
        setMenuAt(next.start);
        setMenuIndex(null);
        if (flash.lines.length > 0 || flash.cuts.length > 0) setFlash({ id: flash.id, lines: [], cuts: [] });
        actions.setText(text);
      },
      select: (next) => {
        if (next.start === selection.start && next.end === selection.end) return;
        setSelection(next);
        history.endStep();
      },
      edit,
      undo: () => restore(history.back()),
      redo: () => restore(history.forward()),
      moveInMenu: (delta) => {
        if (menu === null) return;
        setMenuIndex((menu.activeIndex + delta + menu.items.length) % menu.items.length);
        field.scrollToMenuRow();
      },
      highlightInMenu: setMenuIndex,
      pickFromMenu,
      closeMenu: () => setMenuAt(null),
      setCompareOpen,
    },
    meta: {
      textRef: field.textRef,
      scrollRef: field.scrollRef,
      menuRef: field.menuRef,
      problems,
      marks: lineMarksOf(problems),
      agentChanges:
        state.agentChange === null ? null : lineChangesBetween(state.agentChange.previousText, state.text),
    },
  };

  return <DocumentEditorContext value={value}>{children}</DocumentEditorContext>;
}
