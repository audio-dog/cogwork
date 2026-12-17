// PROTOTYPE — throwaway. The context of the composer of variant A of the Workflow editor
// (wayfinder ticket #1536): the instructions field and its mention menu, which opens when a person
// types `@`. Delete this file with the other workflow-editor-prototype files.

import { useAtom } from "@effect/atom-react";
import { createContext, type KeyboardEvent, type RefObject, use } from "react";

import {
  workflowEditorVariantAAtoms as atoms,
  type CaretAnchor,
  type MentionMenuState,
  noMentionMenu,
} from "../store/workflow-editor-prototype-variant-a";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import type { Mention } from "./workflow-editor-prototype-data";
import { writeBody, writeFrontMatter } from "./workflow-editor-prototype-document";
import {
  caretAnchorOf,
  type MentionRow,
  type MentionRowGroup,
  mentionRowGroups,
  type MentionToken,
  mentionTokenAt,
  withAtSign,
  withMention,
} from "./workflow-editor-prototype-variant-a-composer-mentions";
import { useChangeRecord } from "./workflow-editor-prototype-variant-a-ui";

export interface ComposerContextValue {
  readonly state: {
    /** The `@` token at the caret. `undefined`: the menu is closed. */
    readonly token: MentionToken | undefined;
    readonly groups: ReadonlyArray<MentionRowGroup>;
    readonly rows: ReadonlyArray<MentionRow>;
    readonly activeIndex: number;
    readonly anchor: CaretAnchor | null;
  };
  readonly actions: {
    readonly change: (field: HTMLTextAreaElement) => void;
    readonly select: (field: HTMLTextAreaElement) => void;
    readonly keyDown: (event: KeyboardEvent<HTMLTextAreaElement>) => void;
    readonly blur: () => void;
    readonly highlight: (index: number) => void;
    /** Puts the mention in place of the `@` token. An MCP server also goes into `requires`. */
    readonly pick: (mention: Mention) => void;
    /** Types an `@` at the caret, for a person who does not know the key. */
    readonly insertAtSign: () => void;
  };
  readonly meta: {
    readonly promptRef: RefObject<HTMLTextAreaElement | null>;
  };
}

export const ComposerContext = createContext<ComposerContextValue | null>(null);

export function useComposer() {
  const value = use(ComposerContext);
  if (!value) throw new Error("useComposer needs a composer of the Run form");
  return value;
}

/** The menu that Escape closed stays closed while its token starts at the same place. */
const dismissedFor = (current: MentionMenuState, token: MentionToken | undefined) =>
  token !== undefined && token.start === current.dismissed ? current.dismissed : null;

const showRow = (index: number) =>
  document.querySelector(`[data-wfa-mention-row="${index}"]`)?.scrollIntoView({ block: "nearest" });

export function useMentionComposer(promptRef: RefObject<HTMLTextAreaElement | null>): ComposerContextValue {
  const { state, actions, meta } = useWorkflowEditor();
  const record = useChangeRecord();
  const [stored, setStored] = useAtom(atoms.mentionMenu);
  const menu = stored.workflowId === state.workflowId ? stored : noMentionMenu(state.workflowId);
  const typed = menu.caret === null ? undefined : mentionTokenAt(state.body, menu.caret);
  const token = typed !== undefined && typed.start !== menu.dismissed ? typed : undefined;
  const groups =
    token === undefined
      ? []
      : mentionRowGroups(meta.catalogs.mentionGroups, meta.catalogs.servers, token.query);
  const rows = groups.flatMap((group) => group.rows);
  const activeIndex = Math.min(menu.index, Math.max(rows.length - 1, 0));

  const update = (change: (current: MentionMenuState) => MentionMenuState) =>
    setStored((current) =>
      change(current.workflowId === state.workflowId ? current : noMentionMenu(state.workflowId)),
    );

  /** The caret of the field, and the place of the menu: the `@` of the token at the caret. */
  const placeOf = (field: HTMLTextAreaElement) => {
    const caret = field.selectionStart;
    const next = mentionTokenAt(field.value, caret);
    return { caret, next, anchor: next === undefined ? null : caretAnchorOf(field, next.start) };
  };

  // React writes the new text into the field after the event, and that moves the caret to the
  // end. The caret goes to its place in the next frame, when the field has the new text.
  const moveCaret = (caret: number) => {
    function placeCaret() {
      const field = promptRef.current;
      if (field === null) return;
      field.focus();
      field.setSelectionRange(caret, caret);
      const place = placeOf(field);
      update((current) => ({ ...current, caret: place.caret, anchor: place.anchor }));
    }
    update((current) => ({ ...current, caret, index: 0, dismissed: null, anchor: null }));
    requestAnimationFrame(placeCaret);
  };

  const pick = (mention: Mention) => {
    if (token === undefined) return;
    const inserted = withMention(state.body, token, mention);
    const requires = meta.view?.requires ?? [];
    moveCaret(inserted.caret);
    if (mention.kind !== "server" || requires.includes(mention.name)) return actions.setBody(inserted.body);
    // `setBody` and `requireServer` each start from the text of the last render, so the two
    // together keep only the second. The mention and `requires` go in as one text.
    const withBody = writeBody(state.text, inserted.body);
    const next = writeFrontMatter(withBody, ["requires"], [...requires, mention.name]);
    record(withBody, next);
    actions.setText(next);
  };

  const move = (delta: number) => {
    const index = (activeIndex + delta + rows.length) % rows.length;
    update((current) => ({ ...current, index }));
    showRow(index);
  };

  const keyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (token === undefined || event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      update((current) => ({ ...current, dismissed: token.start }));
      return;
    }
    const row = rows[activeIndex];
    if (row === undefined || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1);
      return;
    }
    if (event.key !== "Enter" && event.key !== "Tab") return;
    event.preventDefault();
    pick(row.mention);
  };

  return {
    state: { token, groups, rows, activeIndex, anchor: menu.anchor },
    actions: {
      change: (field) => {
        const place = placeOf(field);
        actions.setBody(field.value);
        update((current) => ({
          ...current,
          caret: place.caret,
          index: 0,
          anchor: place.anchor,
          dismissed: dismissedFor(current, place.next),
        }));
      },
      select: (field) => {
        const place = placeOf(field);
        update((current) => ({
          ...current,
          caret: place.caret,
          anchor: place.anchor,
          dismissed: dismissedFor(current, place.next),
        }));
      },
      keyDown,
      blur: () => {
        if (token !== undefined) update((current) => ({ ...current, dismissed: token.start }));
      },
      highlight: (index) => update((current) => ({ ...current, index })),
      pick,
      insertAtSign: () => {
        const inserted = withAtSign(state.body, menu.caret ?? state.body.length);
        actions.setBody(inserted.body);
        moveCaret(inserted.caret);
      },
    },
    meta: { promptRef },
  };
}
