// PROTOTYPE — throwaway. The context of the composer of variant A of the Workflow editor
// (wayfinder ticket #1536): the instructions field and its mention menu, which opens when a person
// types `@`. Delete this file with the other workflow-editor-prototype files.

import { useAtom } from "@effect/atom-react";
import { createContext, type RefObject, use } from "react";

import {
  workflowEditorVariantAAtoms as atoms,
  type CaretAnchor,
  type MentionMenuState,
  noMentionMenu,
} from "../store/workflow-editor-prototype-variant-a";
import { useWorkflowEditor } from "./workflow-editor-prototype-context";
import {
  type McpServer,
  mcpServerStateLabels,
  type Mention,
  mentionNamed,
} from "./workflow-editor-prototype-data";
import { writeBody, writeFrontMatter } from "./workflow-editor-prototype-document";
import {
  type MentionRow,
  type MentionRowGroup,
  mentionRowGroups,
  type MentionToken,
  mentionTokenAt,
  withAtSign,
  withMention,
} from "./workflow-editor-prototype-variant-a-composer-mentions";
import {
  buildPrompt,
  endLinesOf,
  placePromptCaret,
  promptAnchorOf,
  promptCaret,
  type PromptChip,
  type PromptChipLookup,
  promptLacksChips,
  promptText,
  withoutEndLines,
} from "./workflow-editor-prototype-variant-a-prompt";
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
    /**
     * Gives the field to the composer, and puts the instructions in it when it shows a different
     * text. The result takes the field from the composer again.
     */
    readonly attach: (field: HTMLElement | null, text: string) => () => void;
    readonly highlight: (index: number) => void;
    /** Puts the mention in place of the `@` token. An MCP server also goes into `requires`. */
    readonly pick: (mention: Mention) => void;
    /** Types an `@` at the caret, for a person who does not know the key. */
    readonly insertAtSign: () => void;
  };
  readonly meta: {
    readonly promptRef: RefObject<HTMLElement | null>;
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

/** The chip of a name in the instructions. An MCP server that is not ready has the warning colour. */
function chipOf(servers: ReadonlyArray<McpServer>, name: string): PromptChip | undefined {
  const mention = mentionNamed(name);
  if (mention === undefined) return undefined;
  const serverState = servers.find((server) => server.name === name)?.state ?? "ready";
  const warning = mention.kind === "server" && serverState !== "ready";
  return {
    kind: mention.kind,
    name,
    warning,
    title: warning ? `${mention.description} (${mcpServerStateLabels[serverState]})` : mention.description,
  };
}

export function useMentionComposer(promptRef: RefObject<HTMLElement | null>): ComposerContextValue {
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
  const lookup: PromptChipLookup = (name) => chipOf(meta.catalogs.servers, name);

  const update = (change: (current: MentionMenuState) => MentionMenuState) =>
    setStored((current) =>
      change(current.workflowId === state.workflowId ? current : noMentionMenu(state.workflowId)),
    );

  /** The caret of the field, and the place of the menu: the `@` of the token at the caret. */
  const placeOf = (field: HTMLElement) => {
    const caret = promptCaret(field);
    const next = mentionTokenAt(promptText(field), caret);
    return { caret, next, anchor: next === undefined ? null : promptAnchorOf(field, next.start) };
  };

  // The field gets the new text after the event, and that moves the caret to the start. The caret
  // goes to its place in the next frame, when the field has the new text.
  const moveCaret = (caret: number) => {
    function placeCaret() {
      const field = promptRef.current;
      if (field === null) return;
      field.focus();
      placePromptCaret(field, caret);
      const place = placeOf(field);
      update((current) => ({ ...current, caret: place.caret, anchor: place.anchor }));
    }
    update((current) => ({ ...current, caret, index: 0, dismissed: null, anchor: null }));
    requestAnimationFrame(placeCaret);
  };

  const pick = (mention: Mention) => {
    if (token === undefined) return;
    // The new lines at the end of the document are not in the field, so a mention at the end of
    // the field gets a space after it, as in the middle of a line.
    const inserted = withMention(withoutEndLines(state.body), token, mention);
    const body = `${inserted.body}${endLinesOf(state.body)}`;
    const requires = meta.view?.requires ?? [];
    moveCaret(inserted.caret);
    if (mention.kind !== "server" || requires.includes(mention.name)) return actions.setBody(body);
    // `setBody` and `requireServer` each start from the text of the last render, so the two
    // together keep only the second. The mention and `requires` go in as one text.
    const withBody = writeBody(state.text, body);
    const next = writeFrontMatter(withBody, ["requires"], [...requires, mention.name]);
    record(withBody, next);
    actions.setText(next);
  };

  const move = (delta: number) => {
    const index = (activeIndex + delta + rows.length) % rows.length;
    update((current) => ({ ...current, index }));
    showRow(index);
  };

  const keyDown = (event: KeyboardEvent) => {
    if (token === undefined || event.isComposing) return;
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

  const change = (field: HTMLElement) => {
    if (promptLacksChips(field, lookup)) {
      const caret = promptCaret(field);
      buildPrompt(field, promptText(field), lookup);
      placePromptCaret(field, caret);
    }
    const place = placeOf(field);
    actions.setBody(`${promptText(field)}${endLinesOf(state.body)}`);
    update((current) => ({
      ...current,
      caret: place.caret,
      index: 0,
      anchor: place.anchor,
      dismissed: dismissedFor(current, place.next),
    }));
  };

  const select = (field: HTMLElement) => {
    const place = placeOf(field);
    update((current) => ({
      ...current,
      caret: place.caret,
      anchor: place.anchor,
      dismissed: dismissedFor(current, place.next),
    }));
  };

  const blur = () => {
    if (token !== undefined) update((current) => ({ ...current, dismissed: token.start }));
  };

  // The composer owns the field as an editor library owns its element: the text and the chips in
  // it, its role, and its listeners. The listeners have the values of this render, and the
  // function that React gets takes them off before the field gets the listeners of the next one.
  const attach = (field: HTMLElement | null, text: string) => {
    const listeners = new AbortController();
    if (field === null) return () => listeners.abort();
    const options = { signal: listeners.signal };
    promptRef.current = field;
    field.setAttribute("role", "textbox");
    field.setAttribute("aria-multiline", "true");
    if (promptText(field) !== text) buildPrompt(field, text, lookup);
    field.addEventListener("input", () => change(field), options);
    // A field that is `plaintext-only` has no select event in React, and the browser has none for an element.
    field.addEventListener("keyup", () => select(field), options);
    field.addEventListener("mouseup", () => select(field), options);
    field.addEventListener("focus", () => select(field), options);
    field.addEventListener("keydown", keyDown, options);
    field.addEventListener("blur", blur, options);
    return () => {
      listeners.abort();
      promptRef.current = null;
    };
  };

  return {
    state: { token, groups, rows, activeIndex, anchor: menu.anchor },
    actions: {
      attach,
      highlight: (index) => update((current) => ({ ...current, index })),
      pick,
      insertAtSign: () => {
        const inserted = withAtSign(state.body, menu.caret ?? withoutEndLines(state.body).length);
        actions.setBody(inserted.body);
        moveCaret(inserted.caret);
      },
    },
    meta: { promptRef },
  };
}
