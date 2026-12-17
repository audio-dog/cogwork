// PROTOTYPE — throwaway (#1739).
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { Kbd, KbdGroup } from "@cogwork/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { RiMoreLine } from "@remixicon/react";
import { type KeyboardEvent, useReducer, useRef } from "react";
import { flushSync } from "react-dom";

import { SettingsRow } from "./settings-prototype-layout";
import { commandLabel } from "./settings-prototype-page-keybindings-data";
import {
  formatShortcutKeyParts,
  formatShortcutLabel,
  isBareEscape,
  keybindingFromKeyboardEvent,
  type KeybindingShortcut,
} from "./settings-prototype-page-keybindings-keys";
import { keybindingConflictLabels, type KeybindingRow } from "./settings-prototype-page-keybindings-rows";
import {
  type KeybindingWhenNode,
  parseKeybindingWhenExpression,
  whenAstToExpression,
} from "./settings-prototype-page-keybindings-when";
import { WarningTooltipIcon, WhenClauseControl } from "./settings-prototype-page-keybindings-when-editor";

export function KeybindingPill({ shortcut }: { shortcut: KeybindingShortcut }) {
  const parts = formatShortcutKeyParts(shortcut);
  return (
    <KbdGroup>
      {parts.map((part, index) => (
        <Kbd key={index === parts.length - 1 ? "key" : part}>{part}</Kbd>
      ))}
    </KbdGroup>
  );
}

const conflictDescriptions: ReadonlyArray<{
  readonly applies: (count: number) => boolean;
  readonly text: (labels: ReadonlyArray<string>) => string;
}> = [
  { applies: (count) => count === 1, text: (labels) => `Conflicts with ${labels[0]}.` },
  { applies: (count) => count > 3, text: (labels) => `Conflicts with ${labels.slice(0, 3).join(", ")}, and more.` },
  { applies: () => true, text: (labels) => `Conflicts with ${labels.join(", ")}.` },
];

export function KeybindingConflictWarning({ labels }: { labels: ReadonlyArray<string> }) {
  if (labels.length === 0) return null;
  const description =
    conflictDescriptions.find((candidate) => candidate.applies(labels.length))?.text(labels) ?? "";
  return (
    <WarningTooltipIcon label={description}>
      {description} The most recent matching binding wins when both conditions can apply.
    </WarningTooltipIcon>
  );
}

export interface KeybindingDraftState {
  readonly keyDraft: string;
  readonly whenDraft: KeybindingWhenNode | undefined;
  readonly isRecording: boolean;
  readonly isWhenDraftValid: boolean;
}

export const keybindingDraftReducer = (
  state: KeybindingDraftState,
  patch: Partial<KeybindingDraftState>,
): KeybindingDraftState => ({ ...state, ...patch });

const whenNodeOf = (when: string) => parseKeybindingWhenExpression(when) ?? undefined;

const createKeybindingRowDraft = (row: KeybindingRow): KeybindingDraftState => ({
  keyDraft: row.key,
  whenDraft: whenNodeOf(row.when),
  isRecording: false,
  isWhenDraftValid: true,
});

export interface KeybindingRowActions {
  readonly allRows: ReadonlyArray<KeybindingRow>;
  readonly onSave: (row: KeybindingRow, key: string, when: string) => void;
  readonly onReset: (row: KeybindingRow) => void;
  readonly onUnassign: (row: KeybindingRow) => void;
  readonly onRemove: (row: KeybindingRow) => void;
}

function useKeybindingRowEditor(row: KeybindingRow, { allRows, onSave }: KeybindingRowActions) {
  const [draft, setDraft] = useReducer(keybindingDraftReducer, row, createKeybindingRowDraft);
  const pillRef = useRef<HTMLButtonElement>(null);
  const { keyDraft, whenDraft, isRecording, isWhenDraftValid } = draft;
  const whenDraftExpression = whenAstToExpression(whenDraft);
  const isDirty = keyDraft !== row.key || whenDraftExpression !== row.when;
  const conflictLabels = keybindingConflictLabels(allRows, {
    rowId: row.id,
    key: keyDraft,
    when: whenDraftExpression,
  });
  const restoresDefaultWhen = row.isUnassigned && whenDraftExpression === "false";
  const dropsDefaultWhen = row.isUnassigned && whenDraftExpression === row.defaultWhen;

  const setKeyDraft = (next: string, patch: Partial<KeybindingDraftState> = {}) =>
    setDraft({
      ...patch,
      keyDraft: next,
      ...(restoresDefaultWhen ? { whenDraft: whenNodeOf(row.defaultWhen) } : {}),
    });

  const captureKeybinding = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Tab" && !isRecording) return;
    event.preventDefault();
    if (event.key === "Escape") event.stopPropagation();
    if (isBareEscape(event)) {
      const field = event.currentTarget;
      flushSync(() =>
        setDraft({
          keyDraft: row.key,
          isRecording: false,
          ...(dropsDefaultWhen ? { whenDraft: whenNodeOf(row.when) } : {}),
        }),
      );
      const focusTarget = pillRef.current;
      if (focusTarget) focusTarget.focus();
      else field.blur();
      return;
    }
    const next = keybindingFromKeyboardEvent(event.nativeEvent);
    if (next) setKeyDraft(next, { isRecording: false });
  };

  return {
    keyDraft,
    whenDraft,
    isRecording,
    isWhenDraftValid,
    whenDraftExpression,
    isDirty,
    conflictLabels,
    setDraft,
    setKeyDraft,
    save: () => onSave(row, keyDraft, whenDraftExpression),
    captureKeybinding,
    pillRef,
  };
}

type KeybindingRowEditor = ReturnType<typeof useKeybindingRowEditor>;

function KeybindingKeyControl({ row, editor }: { row: KeybindingRow; editor: KeybindingRowEditor }) {
  const { keyDraft, isRecording, isDirty, isWhenDraftValid, setDraft, setKeyDraft, save, captureKeybinding } =
    editor;
  const label = commandLabel(row.command);
  const showPill = !isRecording && keyDraft === row.key && row.key.length > 0 && !isDirty;
  const shortcutLabel = row.isUnassigned || !row.shortcut ? "Unassigned" : formatShortcutLabel(row.shortcut);
  return (
    <>
      {isDirty ? (
        <Button size="sm" disabled={keyDraft.trim().length === 0 || !isWhenDraftValid} onClick={save}>
          Save
        </Button>
      ) : null}
      {showPill ? (
        <button
          ref={editor.pillRef}
          type="button"
          onClick={() => setDraft({ isRecording: true })}
          aria-label={`Edit shortcut for ${label}: ${shortcutLabel}`}
          className="-mr-1.5 inline-flex h-8 cursor-pointer items-center rounded-md border border-transparent px-1.5 transition-colors outline-none hover:border-border/70 hover:bg-accent focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/24 focus-visible:ring-inset sm:h-7"
        >
          {row.isUnassigned || !row.shortcut ? (
            <span className="text-sm text-muted-foreground">Unassigned</span>
          ) : (
            <KeybindingPill shortcut={row.shortcut} />
          )}
        </button>
      ) : (
        <Input
          data-keybinding-capture=""
          autoFocus={isRecording}
          aria-label={`Keybinding for ${label}`}
          value={isRecording ? "" : keyDraft}
          placeholder={isRecording ? "Press shortcut" : "Unassigned"}
          className="h-7 w-44 font-mono text-xs md:text-xs"
          onFocus={() => setDraft({ isRecording: true })}
          onBlur={() => setDraft({ isRecording: false })}
          onChange={(event) => setKeyDraft(event.currentTarget.value)}
          onKeyDown={captureKeybinding}
        />
      )}
    </>
  );
}

function KeybindingRowMenu({ row, actions }: { row: KeybindingRow; actions: KeybindingRowActions }) {
  const canReset = row.source === "Custom" && row.defaultKey !== null;
  const canUnassign = row.source === "Default";
  const canRemove = row.source !== "Default" && !row.isUnassigned;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={`Actions for ${commandLabel(row.command)}`}
          />
        }
      >
        <RiMoreLine className="size-3.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-36">
        {canReset ? (
          <DropdownMenuItem onClick={() => actions.onReset(row)}>Reset to default</DropdownMenuItem>
        ) : null}
        {canUnassign ? (
          <DropdownMenuItem variant="destructive" onClick={() => actions.onUnassign(row)}>
            Unassign
          </DropdownMenuItem>
        ) : null}
        {canRemove ? (
          <DropdownMenuItem variant="destructive" onClick={() => actions.onRemove(row)}>
            Remove
          </DropdownMenuItem>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function KeybindingRowTitle({ row }: { row: KeybindingRow }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<span className="flex items-center gap-2" />}>
        {commandLabel(row.command)}
        {row.source === "Default" ? null : <Badge variant="outline">{row.source}</Badge>}
      </TooltipTrigger>
      <TooltipContent side="top">{row.command}</TooltipContent>
    </Tooltip>
  );
}

export function WhenLine({ className, ...control }: Parameters<typeof WhenClauseControl>[0] & { className?: string }) {
  return (
    <span className={cn("flex h-6 items-center gap-1.5", className)}>
      <span className="text-xs leading-none text-muted-foreground/70">When</span>
      <WhenClauseControl {...control} />
    </span>
  );
}

export function KeybindingSettingsRow({
  row,
  anchorId,
  actions,
}: {
  row: KeybindingRow;
  anchorId: string | undefined;
  actions: KeybindingRowActions;
}) {
  const editor = useKeybindingRowEditor(row, actions);
  return (
    <SettingsRow
      id={anchorId}
      className="group/row rounded-none"
      title={<KeybindingRowTitle row={row} />}
      description={
        row.isUnassigned && !editor.isDirty ? (
          "No keyboard shortcut assigned. Click Unassigned to set one."
        ) : (
          <WhenLine
            editLabel={`Edit when clause for ${commandLabel(row.command)}`}
            expression={editor.whenDraftExpression}
            value={editor.whenDraft}
            onChange={(whenDraft) => editor.setDraft({ whenDraft })}
            onValidityChange={(isWhenDraftValid) => editor.setDraft({ isWhenDraftValid })}
          />
        )
      }
      control={
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          <KeybindingConflictWarning labels={editor.conflictLabels} />
          <span className="flex items-center opacity-0 transition-opacity group-focus-within/row:opacity-100 group-hover/row:opacity-100 has-data-popup-open:opacity-100 pointer-coarse:opacity-100">
            <KeybindingRowMenu row={row} actions={actions} />
          </span>
          <KeybindingKeyControl row={row} editor={editor} />
        </div>
      }
    />
  );
}
