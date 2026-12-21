// PROTOTYPE — throwaway. The composer and the home screen of the chat home layout prototype
// (wayfinder ticket #1535). The geometry is that of t3code: the card of `ComposerSurface.tsx` and
// `ChatComposer.tsx`, the row below the card of `ComposerSurface.ContextStrip`, the queue of
// `QueuedRunsControl.tsx`, and the hero of `ChatView.tsx` and `DraftHeroProjectHeading.tsx`. The
// composer of an open thread is a real input on `useChatSession()`; the home composer stays static.
// Delete this file with the other layout-prototype files.

import { Button } from "@cogwork/ui/components/button";
import { InputGroupTextarea } from "@cogwork/ui/components/input-group";
import { cn } from "@cogwork/ui/lib/utils";
import { RiArrowDownSLine } from "@remixicon/react";
import { type ClipboardEvent, type KeyboardEvent, useRef } from "react";

import { noProject } from "../store/layout-prototype";
import { useChatSession } from "./layout-prototype-chat-context";
import { HomeComposer, ProjectHeadline, ScratchHeadline } from "./layout-prototype-composer-home";
import { ComposerCommandMenu, useComposerMenu } from "./layout-prototype-composer-menu";
import { ModelPicker, PermissionChip, usePermissionChipShown } from "./layout-prototype-composer-model";
import { AttachButton, AttachmentStrip, attachmentsOf } from "./layout-prototype-composer-parts-attachments";
import { ComposerChips } from "./layout-prototype-composer-parts-chips";
import { ComposerPrimaryActions } from "./layout-prototype-composer-parts-primary-actions";
import {
  personMessageTexts,
  useChoiceOnlyQuestion,
  useComposerPlaceholder,
  useComposerSubmit,
} from "./layout-prototype-composer-parts-submit";
import {
  focusPromptEnd,
  pluralQueuedMessages,
  type QueueRow,
  QueuedRowActions,
  queueVisibleRows,
} from "./layout-prototype-composer-queue";
import { queuedText, useComposerUi } from "./layout-prototype-composer-ui";
import { usePrototype } from "./layout-prototype-context";
import { threadById } from "./layout-prototype-data";
import { threadDragType } from "./layout-prototype-thread-actions";

/** The width of the chat lane of t3code: `--chat-content-max-width` in a lane with a 3rem inset. */
export const chatLane = "w-full px-12";
export const chatLaneContent = "mx-auto w-full max-w-[46rem]";

/**
 * F3, F4, F5, TC-02: the messages that wait for the turn to end, dashed and unfilled because they are
 * not sent yet. They show at the end of the timeline. The one that moved into the composer stays
 * listed, last, so the person can cancel the edit.
 */
export function QueuedMessages() {
  const { state } = useChatSession();
  const ui = useComposerUi();
  const rows: ReadonlyArray<QueueRow> = [
    ...state.queue.map((message) => ({ id: message.id, text: queuedText(message), editing: false })),
    ...(state.queuedEdit ? [{ id: state.queuedEdit.id, text: state.queuedEdit.text, editing: true }] : []),
  ];
  if (rows.length === 0) return null;
  const collapsible = rows.length > queueVisibleRows;
  const visible = collapsible && !ui.queueShowAll ? rows.slice(0, queueVisibleRows - 1) : rows;
  const lastQueued = state.queue.at(-1)?.id;
  return (
    <section
      aria-label={pluralQueuedMessages(rows.length)}
      data-thread-queue=""
      className="relative flex w-full flex-col gap-2 pb-4"
    >
      <span className="sr-only" aria-live="polite">
        {rows.length} queued
      </span>
      <ol className="flex flex-col items-end gap-3">
        {visible.map((row, position) => (
          <li
            key={row.id}
            aria-label={`Queued message ${position + 1} of ${rows.length}, not sent`}
            aria-current={row.editing ? "true" : undefined}
            className="group/queued flex w-full flex-col items-end gap-1"
          >
            <div
              className={cn(
                "flex max-w-[80%] min-w-0 flex-col rounded-2xl border border-dashed px-3 py-2 text-sm",
                row.editing
                  ? "border-primary/60 text-foreground"
                  : "border-muted-foreground/40 text-muted-foreground",
              )}
            >
              <p className="wrap-anywhere whitespace-pre-wrap">{row.text}</p>
            </div>
            <div className="flex items-center gap-0.5 pe-1 text-xs text-muted-foreground">
              <QueuedRowActions row={row} first={position === 0} last={row.id === lastQueued} />
            </div>
          </li>
        ))}
      </ol>
      {collapsible && (
        <div className="self-end pe-1">
          <Button
            size="xs"
            variant="link"
            className="text-muted-foreground"
            aria-expanded={ui.queueShowAll}
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => ui.setQueueShowAll(!ui.queueShowAll)}
          >
            {ui.queueShowAll ? "Show fewer" : `Show all ${rows.length} queued`}
            <RiArrowDownSLine
              data-icon="inline-end"
              className={cn(
                "transition-transform duration-150 motion-reduce:transition-none",
                ui.queueShowAll && "rotate-180",
              )}
            />
          </Button>
        </div>
      )}
    </section>
  );
}

const hasDragType = (event: DragEvent, type: string) => event.dataTransfer?.types.includes(type) === true;

function clearDragOver(form: HTMLFormElement) {
  form.removeAttribute("data-thread-context-over");
  form.removeAttribute("data-file-drag-over");
}

/**
 * G5: a sidebar row dropped on the composer becomes a thread chip; F8: dropped files attach. The
 * highlight is a data attribute on the form, as `threadContextDrag.ts` of t3code sets it.
 */
function useComposerDrop() {
  const { state, actions } = useChatSession();
  function dragOver(event: DragEvent, form: HTMLFormElement) {
    const thread = hasDragType(event, threadDragType);
    if (!thread && !hasDragType(event, "Files")) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    form.setAttribute(thread ? "data-thread-context-over" : "data-file-drag-over", "true");
  }
  function dragLeave(event: DragEvent, form: HTMLFormElement) {
    if (event.relatedTarget instanceof Node && form.contains(event.relatedTarget)) return;
    clearDragOver(form);
  }
  function drop(event: DragEvent, form: HTMLFormElement) {
    clearDragOver(form);
    const threadId = event.dataTransfer?.getData(threadDragType) ?? "";
    if (threadId !== "") {
      event.preventDefault();
      const id = `thread-${threadId}`;
      if (!state.contexts.some((context) => context.id === id)) {
        actions.addContext({ id, kind: "thread", label: threadById(threadId).title });
      }
      return;
    }
    const files = Array.from(event.dataTransfer?.files ?? []);
    if (files.length === 0) return;
    event.preventDefault();
    actions.addAttachments(attachmentsOf(files));
  }
  return (form: HTMLFormElement | null) => {
    if (!form) return undefined;
    const listeners = {
      dragover: (event: DragEvent) => dragOver(event, form),
      dragleave: (event: DragEvent) => dragLeave(event, form),
      drop: (event: DragEvent) => drop(event, form),
    };
    form.addEventListener("dragover", listeners.dragover);
    form.addEventListener("dragleave", listeners.dragleave);
    form.addEventListener("drop", listeners.drop);
    return () => {
      form.removeEventListener("dragover", listeners.dragover);
      form.removeEventListener("dragleave", listeners.dragleave);
      form.removeEventListener("drop", listeners.drop);
    };
  };
}

/** CO-30: ↑ at the start of an empty prompt recalls the person's earlier messages; ↓ goes back. */
function useHistoryRecall() {
  const { state, actions } = useChatSession();
  const ui = useComposerUi();
  const entries = personMessageTexts(state.messages);
  const recalled = ui.historyIndex === null ? undefined : entries.at(-1 - ui.historyIndex);
  const onRecalled = recalled !== undefined && state.draft === recalled;
  const position = onRecalled && ui.historyIndex !== null ? ui.historyIndex : -1;
  function show(index: number, text: string, caret: number) {
    ui.setHistoryIndex(index < 0 ? null : index);
    actions.setDraft(text);
    ui.setCaret(caret);
  }
  return (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!onRecalled && state.draft !== "") return false;
    const prompt = event.currentTarget;
    if (event.key === "ArrowUp") {
      const entry = entries.at(-2 - position);
      if (prompt.selectionStart !== 0 || entry === undefined || position + 1 >= entries.length) return false;
      show(position + 1, entry, 0);
      requestAnimationFrame(() => prompt.setSelectionRange(0, 0));
      return true;
    }
    if (!onRecalled || prompt.selectionEnd !== prompt.value.length) return false;
    const entry = position === 0 ? "" : (entries.at(-position) ?? "");
    show(position - 1, entry, entry.length);
    return true;
  };
}

/**
 * The composer of an open thread: the reply banner, the `@` `$` `/` drawer, the attachments and
 * chips, the prompt, and the footer — attach on the left, then the model and Permission mode, then
 * the primary actions. t3code shows no context strip under the card of an open thread by default.
 */
export function ThreadComposer() {
  const { state, actions } = useChatSession();
  const ui = useComposerUi();
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menu = useComposerMenu(promptRef);
  const submit = useComposerSubmit();
  const recallHistory = useHistoryRecall();
  const dropTargetRef = useComposerDrop();
  const placeholderText = useComposerPlaceholder();
  const choiceOnly = useChoiceOnlyQuestion();
  const permissionChipShown = usePermissionChipShown();
  const hasChips = state.contexts.length > 0 || state.citations.length > 0;
  const hasTop = hasChips || state.attachments.length > 0;

  function onMenuKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      menu.dismiss();
      return true;
    }
    if (event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return false;
    if ((event.key === "ArrowDown" || event.key === "ArrowUp") && menu.items.length > 0) {
      menu.move(event.key === "ArrowDown" ? 1 : -1);
      return true;
    }
    if (event.key === "Tab") return menu.pickActive();
    if (event.key === "Enter") {
      menu.pickActive();
      return true;
    }
    return false;
  }

  function onQueueChord(event: KeyboardEvent<HTMLTextAreaElement>) {
    const mod = event.metaKey || event.ctrlKey;
    if (event.key === "Enter" && mod && event.shiftKey) {
      if (state.queue.length > 0) actions.steerNextQueued();
      return true;
    }
    if (event.key !== "ArrowUp" || !event.altKey || mod || event.shiftKey) return false;
    if (state.queue.length === 0 || state.queuedEdit !== null) return false;
    actions.editLastQueued();
    ui.setQueueShowAll(true);
    focusPromptEnd();
    return true;
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.nativeEvent.isComposing) return;
    const handled =
      (menu.trigger !== undefined && onMenuKey(event)) ||
      onQueueChord(event) ||
      ((event.key === "ArrowUp" || event.key === "ArrowDown") &&
        !event.shiftKey &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        recallHistory(event));
    if (handled) {
      event.preventDefault();
      return;
    }
    if (event.key !== "Enter" || event.shiftKey) return;
    event.preventDefault();
    submit(event.metaKey || event.ctrlKey);
  }

  function onPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const images = Array.from(event.clipboardData.files).filter((file) => file.type.startsWith("image/"));
    if (images.length === 0) return;
    event.preventDefault();
    actions.addAttachments(attachmentsOf(images));
  }

  return (
    <form
      ref={dropTargetRef}
      data-thread-context-drop=""
      data-chat-composer-form=""
      className="group/composer @container/composer relative"
      onSubmit={(event) => event.preventDefault()}
    >
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length > 0) actions.addAttachments(attachmentsOf(files));
        }}
      />
      <div className="relative">
        {menu.trigger && <ComposerCommandMenu menu={menu} trigger={menu.trigger.kind} />}
        {/*
          `ComposerSurface` of t3code: a card, not an input group. `InputGroup` greys and fades itself
          while any control in it is disabled, so an empty draft made the card grey.
          A real build needs this surface in `@cogwork/ui`.
        */}
        <div
          data-chat-composer-surface=""
          className="relative z-10 flex w-full min-w-0 flex-col rounded-2xl border border-foreground/8 bg-card shadow-[0_1px_2px_rgb(0_0_0/5%)] transition-[background-color] duration-200 in-data-[file-drag-over]:bg-accent/45 in-data-[file-drag-over]:ring-1 in-data-[file-drag-over]:ring-primary/70 in-data-[file-drag-over]:ring-inset in-data-[thread-context-over]:bg-accent/45 in-data-[thread-context-over]:ring-1 in-data-[thread-context-over]:ring-primary/70 in-data-[thread-context-over]:ring-inset dark:bg-card"
        >
          {hasTop && (
            <div className="flex flex-col items-stretch gap-3 px-4 pt-4 text-sm text-foreground">
              <AttachmentStrip />
              {hasChips && <ComposerChips />}
            </div>
          )}
          <InputGroupTextarea
            ref={promptRef}
            data-composer-prompt=""
            aria-label={`Message ${state.title}`}
            placeholder={placeholderText}
            value={state.draft}
            readOnly={choiceOnly}
            rows={2}
            className={cn("min-h-16 px-4 pb-2 text-sm", hasTop ? "pt-1" : "pt-4")}
            onChange={(event) => {
              actions.setDraft(event.currentTarget.value);
              ui.setCaret(event.currentTarget.selectionStart);
              ui.setMenuIndex(0);
              if (event.currentTarget.value === "") ui.setDismissedTrigger(null);
            }}
            onSelect={(event) => ui.setCaret(event.currentTarget.selectionStart)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
          />
          <div className="flex items-center px-2 pb-2">
            <div className="me-2">
              <AttachButton inputRef={fileInputRef} />
            </div>
            <div className="flex min-w-0 flex-1 items-center justify-end gap-2">
              <div className="relative flex min-w-0 flex-1 items-center justify-end gap-0.5">
                <ModelPicker />
                {permissionChipShown && <PermissionChip />}
              </div>
              <ComposerPrimaryActions />
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

/**
 * The home screen: no thread is open. The composer starts at half of the height minus 5rem, and
 * the headline hangs above it, so the composer does not move when the headline changes.
 */
export function HomeBody() {
  const { state } = usePrototype();
  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0 flex flex-col *:shrink-0 before:basis-[max(0px,calc(50%-5rem))]">
        <div className={chatLane}>
          <div className={`relative ${chatLaneContent}`}>
            <div className="absolute inset-x-0 bottom-full pb-4">
              {state.draftProject === noProject ? <ScratchHeadline /> : <ProjectHeadline />}
            </div>
            <HomeComposer />
          </div>
        </div>
      </div>
    </div>
  );
}
