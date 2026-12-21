// PROTOTYPE — throwaway (#1739).
import { Badge } from "@cogwork/ui/components/badge";
import { Button } from "@cogwork/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@cogwork/ui/components/dropdown-menu";
import { Input } from "@cogwork/ui/components/input";
import { Kbd, KbdGroup } from "@cogwork/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { cn } from "@cogwork/ui/lib/utils";
import { useAtom } from "@effect/atom-react";
import { RiMoreLine } from "@remixicon/react";
import {
  type HotkeyChord,
  matchesKeyboardEvent,
  type ReactHotkeyRecorder,
  useFormatForDisplay,
  useHotkeyRecorder,
} from "@tanstack/react-hotkeys";
import * as Atom from "effect/reactivity/Atom";
import { type Ref, useId, useRef } from "react";
import { flushSync } from "react-dom";

import { SettingsRow } from "./settings-prototype-layout";
import { commandLabel } from "./settings-prototype-page-keybindings-data";
import { keybindingConflictLabels, type KeybindingRow } from "./settings-prototype-page-keybindings-rows";
import {
  type KeybindingWhenNode,
  parseKeybindingWhenExpression,
  whenAstToExpression,
} from "./settings-prototype-page-keybindings-when";
import { WarningTooltipIcon, WhenClauseControl } from "./settings-prototype-page-keybindings-when-editor";

function KeybindingPill({ chord }: { chord: HotkeyChord }) {
  const formatForDisplay = useFormatForDisplay();
  const parts = formatForDisplay(chord, { parts: true });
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
  {
    applies: (count) => count > 3,
    text: (labels) => `Conflicts with ${labels.slice(0, 3).join(", ")}, and more.`,
  },
  { applies: () => true, text: (labels) => `Conflicts with ${labels.join(", ")}.` },
];

export function KeybindingConflictWarning({ labels }: { labels: ReadonlyArray<string> }) {
  const description =
    conflictDescriptions.find((candidate) => candidate.applies(labels.length))?.text(labels) ?? "";
  return labels.length === 0 ? null : (
    <WarningTooltipIcon label={description}>
      {description} The most recent matching binding wins when both conditions can apply.
    </WarningTooltipIcon>
  );
}

export interface KeybindingDraftState {
  readonly keyDraft: string;
  readonly whenDraft: KeybindingWhenNode | undefined;
  readonly isWhenDraftValid: boolean;
}

const keybindingDraftAtom = Atom.family((_instance: string) =>
  Atom.make<KeybindingDraftState | undefined>(undefined),
);

export function useKeybindingDraft(initialDraft: KeybindingDraftState) {
  const [changedDraft, setChangedDraft] = useAtom(keybindingDraftAtom(useId()));
  const setDraft = (patch: Partial<KeybindingDraftState>) =>
    setChangedDraft((current) => ({ ...(current ?? initialDraft), ...patch }));
  return [changedDraft ?? initialDraft, setDraft] as const;
}

const whenNodeOf = (when: string) => parseKeybindingWhenExpression(when) ?? undefined;

const createKeybindingRowDraft = (row: KeybindingRow): KeybindingDraftState => ({
  keyDraft: row.key,
  whenDraft: whenNodeOf(row.when),
  isWhenDraftValid: true,
});

export interface KeybindingRowActions {
  readonly allRows: ReadonlyArray<KeybindingRow>;
  readonly onSave: (row: KeybindingRow, key: string, when: string) => void;
  readonly onReset: (row: KeybindingRow) => void;
  readonly onUnassign: (row: KeybindingRow) => void;
  readonly onRemove: (row: KeybindingRow) => void;
}

export function useKeybindingRecorder(handlers: {
  onRecord: (chord: HotkeyChord) => void;
  onCancel: () => void;
}) {
  return useHotkeyRecorder({ ignoreInputs: false, recordTab: true, cancelOnBlur: false, ...handlers });
}

export function KeybindingCaptureField({
  label,
  keyDraft,
  recorder,
  ref,
  onChange,
  onCancel,
}: {
  label: string;
  keyDraft: string;
  recorder: ReactHotkeyRecorder<HotkeyChord>;
  ref?: Ref<HTMLInputElement>;
  onChange: (keyDraft: string) => void;
  onCancel: () => void;
}) {
  return (
    <Input
      ref={ref}
      data-keybinding-capture=""
      aria-label={`Keybinding for ${label}`}
      value={recorder.isRecording ? "" : keyDraft}
      placeholder={recorder.isRecording ? "Press shortcut" : "Unassigned"}
      className="h-7 w-44 font-mono text-xs md:text-xs"
      onFocus={recorder.startRecording}
      onBlur={recorder.stopRecording}
      onChange={(event) => onChange(event.currentTarget.value)}
      onKeyDown={(event) => {
        if (event.key === "Tab") return;
        event.preventDefault();
        if (event.key === "Escape") event.stopPropagation();
        if (matchesKeyboardEvent(event.nativeEvent, "Escape")) {
          onCancel();
          return;
        }
        recorder.startRecording();
      }}
    />
  );
}

function useKeybindingRowEditor(row: KeybindingRow, { allRows, onSave }: KeybindingRowActions) {
  const [draft, setDraft] = useKeybindingDraft(createKeybindingRowDraft(row));
  const pillRef = useRef<HTMLButtonElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const { keyDraft, whenDraft, isWhenDraftValid } = draft;
  const whenDraftExpression = whenAstToExpression(whenDraft);
  const isDirty = keyDraft !== row.key || whenDraftExpression !== row.when;
  const conflictLabels = keybindingConflictLabels(allRows, {
    rowId: row.id,
    key: keyDraft,
    when: whenDraftExpression,
  });
  const restoresDefaultWhen = row.isUnassigned && whenDraftExpression === "false";
  const dropsDefaultWhen = row.isUnassigned && whenDraftExpression === row.defaultWhen;

  const setKeyDraft = (next: string) =>
    setDraft(
      restoresDefaultWhen ? { keyDraft: next, whenDraft: whenNodeOf(row.defaultWhen) } : { keyDraft: next },
    );

  const cancelKeyDraft = () => {
    flushSync(() =>
      setDraft(
        dropsDefaultWhen ? { keyDraft: row.key, whenDraft: whenNodeOf(row.when) } : { keyDraft: row.key },
      ),
    );
    const pill = pillRef.current;
    if (pill) pill.focus();
    else fieldRef.current?.blur();
  };

  const recorder = useKeybindingRecorder({ onRecord: setKeyDraft, onCancel: cancelKeyDraft });

  const startKeyCapture = () => {
    flushSync(recorder.startRecording);
    fieldRef.current?.focus();
  };

  return {
    keyDraft,
    whenDraft,
    isWhenDraftValid,
    whenDraftExpression,
    isDirty,
    conflictLabels,
    setDraft,
    setKeyDraft,
    cancelKeyDraft,
    startKeyCapture,
    save: () => onSave(row, keyDraft, whenDraftExpression),
    recorder,
    pillRef,
    fieldRef,
  };
}

type KeybindingRowEditor = ReturnType<typeof useKeybindingRowEditor>;

function KeybindingKeyControl({ row, editor }: { row: KeybindingRow; editor: KeybindingRowEditor }) {
  const {
    keyDraft,
    isDirty,
    isWhenDraftValid,
    setKeyDraft,
    cancelKeyDraft,
    startKeyCapture,
    save,
    recorder,
  } = editor;
  const formatForDisplay = useFormatForDisplay();
  const label = commandLabel(row.command);
  const shownChord = row.isUnassigned ? null : row.chord;
  const showPill = !recorder.isRecording && keyDraft === row.key && row.key.length > 0 && !isDirty;
  return (
    <>
      {isDirty ? (
        <Button size="sm" disabled={keyDraft.trim().length === 0 || !isWhenDraftValid} onClick={save}>
          Save
        </Button>
      ) : null}
      {showPill ? (
        <Button
          ref={editor.pillRef}
          type="button"
          variant="ghost"
          size="sm"
          className="-mr-1.5 px-1.5"
          onClick={startKeyCapture}
          aria-label={`Edit shortcut for ${label}: ${shownChord ? formatForDisplay(shownChord) : "Unassigned"}`}
        >
          {shownChord ? (
            <KeybindingPill chord={shownChord} />
          ) : (
            <span className="text-muted-foreground">Unassigned</span>
          )}
        </Button>
      ) : (
        <KeybindingCaptureField
          ref={editor.fieldRef}
          label={label}
          keyDraft={keyDraft}
          recorder={recorder}
          onChange={setKeyDraft}
          onCancel={cancelKeyDraft}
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
        <RiMoreLine />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-36">
        <DropdownMenuGroup>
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
        </DropdownMenuGroup>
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

export function WhenLine({
  className,
  ...control
}: Parameters<typeof WhenClauseControl>[0] & { className?: string }) {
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
