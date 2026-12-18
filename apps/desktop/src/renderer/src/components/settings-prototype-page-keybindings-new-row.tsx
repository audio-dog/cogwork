// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
  ComboboxTrigger,
} from "@cogwork/ui/components/combobox";
import { Kbd } from "@cogwork/ui/components/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { RiCloseLine } from "@remixicon/react";
import { useFormatForDisplay } from "@tanstack/react-hotkeys";
import { useReducer, useRef, useState } from "react";

import { SettingsRow } from "./settings-prototype-layout";
import { commandLabel } from "./settings-prototype-page-keybindings-data";
import {
  KeybindingCaptureField,
  KeybindingConflictWarning,
  keybindingDraftReducer,
  useKeybindingRecorder,
  WhenLine,
} from "./settings-prototype-page-keybindings-row";
import {
  buildKeybindingCommandOptions,
  commandMatchesQuery,
  keybindingConflictLabels,
  type KeybindingRow,
} from "./settings-prototype-page-keybindings-rows";
import { whenAstToExpression } from "./settings-prototype-page-keybindings-when";

function NewKeybindingCommandSelect({
  command,
  allRows,
  onChange,
}: {
  command: string | null;
  allRows: ReadonlyArray<KeybindingRow>;
  onChange: (command: string) => void;
}) {
  const formatForDisplay = useFormatForDisplay();
  const shortcutsOf = (option: string) =>
    allRows.flatMap((row) =>
      row.command === option && row.chord && row.when !== "false"
        ? [{ id: row.id, label: formatForDisplay(row.chord), when: row.when }]
        : [],
    );
  return (
    <Combobox
      items={buildKeybindingCommandOptions(allRows)}
      defaultOpen
      itemToStringLabel={commandLabel}
      filter={(option: string, query) => commandMatchesQuery(option, query)}
      autoHighlight
      value={command}
      onValueChange={(value) => {
        if (value) onChange(value);
      }}
    >
      <ComboboxTrigger
        aria-label="Command"
        render={<Button variant="outline" size="sm" className="w-56 justify-between font-normal" />}
      >
        <span className="truncate">{command ? commandLabel(command) : "Command"}</span>
      </ComboboxTrigger>
      <ComboboxContent aria-label="Command" align="end" className="w-96">
        <ComboboxInput autoFocus showTrigger={false} placeholder="Search" aria-label="Search" />
        <ComboboxEmpty>No results found.</ComboboxEmpty>
        <ComboboxList>
          {(option: string) => (
            <ComboboxItem key={option} value={option}>
              <div className="flex min-w-0 flex-1 items-center justify-between gap-3">
                <span>{commandLabel(option)}</span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  {shortcutsOf(option).map((shortcut) => (
                    <Kbd key={shortcut.id} title={shortcut.when || undefined}>
                      {shortcut.label}
                    </Kbd>
                  ))}
                </span>
              </div>
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
}

export function NewKeybindingSettingsRow({
  allRows,
  onSave,
  onCancel,
}: {
  allRows: ReadonlyArray<KeybindingRow>;
  onSave: (command: string, key: string, when: string) => void;
  onCancel: () => void;
}) {
  const [commandDraft, setCommandDraft] = useState<string | null>(null);
  const [draft, setDraft] = useReducer(keybindingDraftReducer, {
    keyDraft: "",
    whenDraft: undefined,
    isWhenDraftValid: true,
  });
  const whenDraftExpression = whenAstToExpression(draft.whenDraft);
  const conflictLabels = keybindingConflictLabels(allRows, {
    rowId: "new",
    key: draft.keyDraft,
    when: whenDraftExpression,
  });
  const targetLabel = commandDraft === null ? "new keybinding" : commandLabel(commandDraft);
  const canSave = commandDraft !== null && draft.keyDraft.trim().length > 0 && draft.isWhenDraftValid;

  const fieldRef = useRef<HTMLInputElement>(null);
  const cancelKeyDraft = () => {
    setDraft({ keyDraft: "" });
    fieldRef.current?.blur();
  };
  const recorder = useKeybindingRecorder({
    onRecord: (keyDraft) => setDraft({ keyDraft }),
    onCancel: cancelKeyDraft,
  });

  return (
    <SettingsRow
      className="bg-muted/15"
      title="New keybinding"
      description={
        <WhenLine
          editLabel={`Edit when clause for ${targetLabel}`}
          expression={whenDraftExpression}
          value={draft.whenDraft}
          onChange={(whenDraft) => setDraft({ whenDraft })}
          onValidityChange={(isWhenDraftValid) => setDraft({ isWhenDraftValid })}
        />
      }
      control={
        <div className="flex flex-wrap items-center gap-2">
          <NewKeybindingCommandSelect command={commandDraft} allRows={allRows} onChange={setCommandDraft} />
          <KeybindingConflictWarning labels={conflictLabels} />
          <KeybindingCaptureField
            ref={fieldRef}
            label={targetLabel}
            keyDraft={draft.keyDraft}
            recorder={recorder}
            onChange={(keyDraft) => setDraft({ keyDraft })}
            onCancel={cancelKeyDraft}
          />
          <Button
            size="sm"
            disabled={!canSave}
            onClick={() => {
              if (commandDraft !== null) onSave(commandDraft, draft.keyDraft, whenDraftExpression);
            }}
          >
            Save
          </Button>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label="Cancel new keybinding"
                  onClick={onCancel}
                />
              }
            >
              <RiCloseLine />
            </TooltipTrigger>
            <TooltipContent side="top">Cancel</TooltipContent>
          </Tooltip>
        </div>
      }
    />
  );
}
