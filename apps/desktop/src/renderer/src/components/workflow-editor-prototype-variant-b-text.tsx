// PROTOTYPE — throwaway. The text column of variant B ("Document") of the Workflow editor prototype
// (wayfinder ticket #1536): the whole document in one text field, above the rows that show its
// colour, its gutter and its marks, with the menu at the caret and the status line. Delete this
// file with the other workflow-editor-prototype files.

import "./workflow-editor-prototype-variant-b-text.css";
import { Button } from "@cogwork/ui/components/button";
import { RiCheckLine } from "@remixicon/react";
import type { KeyboardEvent } from "react";

import type { TextSelection } from "../store/workflow-editor-prototype-variant-b";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import { useDocumentEditor } from "./workflow-editor-prototype-variant-b-context";
import { indentEdit, newLineEdit, outdentEdit } from "./workflow-editor-prototype-variant-b-edits";
import { CompletionMenu } from "./workflow-editor-prototype-variant-b-menu";
import { DocumentRows } from "./workflow-editor-prototype-variant-b-rows";

type TextKeyEvent = KeyboardEvent<HTMLTextAreaElement>;

const selectionOf = (field: HTMLTextAreaElement): TextSelection => ({
  start: field.selectionStart,
  end: field.selectionEnd,
});

const hasModifier = (event: TextKeyEvent) => event.metaKey || event.ctrlKey || event.altKey;

/** The keys of the text field. Each handler says if it took the key. */
function useTextKeys() {
  const { state } = useWorkflowEditor();
  const { state: editor, actions } = useDocumentEditor();

  function onMenuKey(event: TextKeyEvent) {
    const { menu } = editor;
    if (menu === null || hasModifier(event)) return false;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      actions.moveInMenu(event.key === "ArrowDown" ? 1 : -1);
      return true;
    }
    if (event.key === "Enter" || (event.key === "Tab" && !event.shiftKey)) {
      actions.pickFromMenu(menu.items[menu.activeIndex]);
      return true;
    }
    if (event.key !== "Escape") return false;
    actions.closeMenu();
    return true;
  }

  function onHistoryKey(event: TextKeyEvent) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return false;
    const key = event.key.toLowerCase();
    if (key === "z" && !event.shiftKey) {
      actions.undo();
      return true;
    }
    if (key !== "y" && key !== "z") return false;
    actions.redo();
    return true;
  }

  function onEnter(event: TextKeyEvent) {
    const selection = selectionOf(event.currentTarget);
    const next = newLineEdit(state.text, selection);
    // A new line with no indent is the one of the text field, which also scrolls to the caret.
    if (next.text.length - state.text.length === 1 - (selection.end - selection.start)) return false;
    actions.edit(next);
    return true;
  }

  function onEditKey(event: TextKeyEvent) {
    if (hasModifier(event)) return false;
    if (event.key === "Enter" && !event.shiftKey) return onEnter(event);
    if (event.key !== "Tab") return false;
    const selection = selectionOf(event.currentTarget);
    actions.edit(event.shiftKey ? outdentEdit(state.text, selection) : indentEdit(state.text, selection));
    return true;
  }

  return (event: TextKeyEvent) => {
    if (event.nativeEvent.isComposing) return;
    if (onMenuKey(event) || onHistoryKey(event) || onEditKey(event)) event.preventDefault();
  };
}

function DocumentTextField() {
  const { state } = useWorkflowEditor();
  const { actions, meta } = useDocumentEditor();
  const onKeyDown = useTextKeys();
  return (
    <textarea
      ref={meta.textRef}
      aria-label="The Workflow document"
      className="wfb-text wfb-input"
      value={state.text}
      wrap="soft"
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      onChange={(event) => actions.type(event.currentTarget.value, selectionOf(event.currentTarget))}
      onSelect={(event) => actions.select(selectionOf(event.currentTarget))}
      onKeyDown={onKeyDown}
      onBlur={actions.closeMenu}
      // The sheet scrolls, not the text field. A browser that scrolls the field to show the caret
      // would move its text away from the rows behind it.
      onScroll={(event) => event.currentTarget.scrollTo(0, 0)}
    />
  );
}

function DecodeState() {
  const { meta } = useWorkflowEditor();
  const { actions } = useDocumentEditor();
  if (meta.reading.kind === "decoded") {
    return (
      <span className="ml-auto flex items-center gap-1 text-success">
        <RiCheckLine className="size-3.5" />
        Valid
      </span>
    );
  }
  const { line, message } = meta.reading.refusal;
  if (line === null) return <span className="ml-auto truncate text-destructive">{message}</span>;
  return (
    <Button
      size="xs"
      variant="link"
      className="ml-auto h-auto min-w-0 p-0 text-destructive"
      onClick={() => actions.goToLine(line)}
    >
      <span className="truncate">
        Line {line}: {message}
      </span>
    </Button>
  );
}

function StatusLine() {
  const { meta } = useWorkflowEditor();
  const { state } = useDocumentEditor();
  return (
    <footer className="flex h-7 shrink-0 items-center gap-4 border-t px-3 text-xs text-muted-foreground">
      <span className="shrink-0 tabular-nums">
        Ln {state.position.line}, Col {state.position.column}
      </span>
      {meta.view !== null && (
        <span className="shrink-0">{meta.view.form === "message" ? "Sends a message" : "Starts a Run"}</span>
      )}
      <DecodeState />
    </footer>
  );
}

export function DocumentText() {
  const { meta } = useDocumentEditor();
  return (
    <section aria-label="Document" className="wfb-editor relative flex min-h-0 min-w-0 flex-1 flex-col">
      <div ref={meta.scrollRef} className="wfb-scroll">
        <div className="wfb-sheet">
          <DocumentRows />
          <DocumentTextField />
        </div>
      </div>
      <CompletionMenu />
      <StatusLine />
    </section>
  );
}
