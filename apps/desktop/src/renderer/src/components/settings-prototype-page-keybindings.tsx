// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@cogwork/ui/components/collapsible";
import { Empty, EmptyDescription, EmptyHeader } from "@cogwork/ui/components/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@cogwork/ui/components/input-group";
import { Skeleton } from "@cogwork/ui/components/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@cogwork/ui/components/tooltip";
import { useAtom } from "@effect/atom-react";
import { RiAddLine, RiArrowRightSLine, RiFileCodeLine, RiSearchLine } from "@remixicon/react";
import { matchesKeyboardEvent } from "@tanstack/react-hotkeys";
import * as Option from "effect/Option";
import * as Atom from "effect/reactivity/Atom";
import * as Schema from "effect/Schema";
import { useDeferredValue, useId } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import { SettingsGroup, SettingsPageContainer, SettingsSection } from "./settings-prototype-layout";
import {
  allKeybindingGroups,
  initialPersonKeybindingRules,
  keybindingGroupFor,
  type KeybindingRule,
  keybindingSearchAnchorId,
  keybindingSectionId,
  keybindingsFileName,
} from "./settings-prototype-page-keybindings-data";
import { NewKeybindingSettingsRow } from "./settings-prototype-page-keybindings-new-row";
import { type KeybindingRowActions, KeybindingSettingsRow } from "./settings-prototype-page-keybindings-row";
import {
  addKeybindingRule,
  buildKeybindingRows,
  filterKeybindingRows,
  type KeybindingRow,
  removeKeybindingRow,
  resetKeybindingRow,
  saveKeybindingRow,
  unassignKeybindingRow,
} from "./settings-prototype-page-keybindings-rows";

function KeybindingsSearchInput({ query, onChange }: { query: string; onChange: (next: string) => void }) {
  return (
    <InputGroup className="min-w-0 basis-full sm:flex-1 sm:basis-0">
      <InputGroupAddon>
        <RiSearchLine aria-hidden />
      </InputGroupAddon>
      <InputGroupInput
        type="search"
        enterKeyHint="search"
        className="[&::-webkit-search-cancel-button]:hidden"
        value={query}
        onChange={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (!matchesKeyboardEvent(event.nativeEvent, "Escape")) return;
          event.preventDefault();
          if (query.length === 0 && !event.repeat) {
            event.currentTarget.blur();
            return;
          }
          event.stopPropagation();
          onChange("");
        }}
        placeholder="Search keybindings"
        aria-label="Search keybindings"
      />
    </InputGroup>
  );
}

function KeybindingsGroupsSkeleton() {
  return (
    <>
      <div aria-hidden className="flex flex-col gap-2.5">
        <Skeleton className="h-3 w-24 rounded-full" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
      <div aria-hidden className="flex flex-col gap-2.5">
        <Skeleton className="h-3 w-24 rounded-full" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    </>
  );
}

function KeybindingsGroups({
  rows,
  actions,
}: {
  rows: ReadonlyArray<KeybindingRow>;
  actions: KeybindingRowActions;
}) {
  const isFirstRowOfCommand = (row: KeybindingRow, index: number) =>
    rows.findIndex((candidate) => candidate.command === row.command) === index;
  const groups = allKeybindingGroups
    .map((group) => ({
      ...group,
      rows: rows.flatMap((row, index) =>
        keybindingGroupFor(row.command).id === group.id
          ? [
              {
                row,
                anchorId: isFirstRowOfCommand(row, index) ? keybindingSearchAnchorId(row.command) : undefined,
              },
            ]
          : [],
      ),
    }))
    .filter((group) => group.rows.length > 0);
  if (groups.length === 0) {
    return (
      <SettingsGroup>
        <Empty>
          <EmptyHeader>
            <EmptyDescription>No keybindings match your search.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </SettingsGroup>
    );
  }
  return groups.map((group) => (
    <SettingsSection key={group.id} id={keybindingSectionId(group.id)} title={group.title}>
      {group.rows.map(({ row, anchorId }) => (
        <KeybindingSettingsRow key={row.id} row={row} anchorId={anchorId} actions={actions} />
      ))}
    </SettingsSection>
  ));
}

const encodeKeybindingsFile = Schema.encodeOption(Schema.fromJsonString(Schema.Unknown, { space: 2 }));

function KeybindingsFilePreview({ rules }: { rules: ReadonlyArray<KeybindingRule> }) {
  return (
    <SettingsGroup className="sticky bottom-0 z-10 bg-background">
      <Collapsible>
        <CollapsibleTrigger
          render={<Button variant="ghost" className="group h-10 w-full justify-start px-3 sm:px-4" />}
        >
          <RiArrowRightSLine
            aria-hidden
            data-icon="inline-start"
            className="transition-transform duration-150 group-data-panel-open:rotate-90 motion-reduce:transition-none"
          />
          Prototype: the file
          <span className="ml-auto font-mono font-normal text-muted-foreground">
            {keybindingsFileName} · {rules.length} {rules.length === 1 ? "rule" : "rules"}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <pre
            aria-label={`${keybindingsFileName}, read-only`}
            className="max-h-64 overflow-auto border-t border-border/50 px-3 py-3 font-mono text-xs leading-relaxed text-foreground sm:px-4"
          >
            {Option.getOrElse(encodeKeybindingsFile(rules), () => "")}
          </pre>
        </CollapsibleContent>
      </Collapsible>
    </SettingsGroup>
  );
}

const isKeybindingTarget = (targetId: string) => targetId.startsWith("keybinding-");

const rulesAtom = Atom.family((_instance: string) => Atom.make(initialPersonKeybindingRules));
const searchAtom = Atom.family((_instance: string) => Atom.make({ query: "", at: 0 }));
const isAddingBindingAtom = Atom.family((_instance: string) => Atom.make(false));
const fileOpenCountAtom = Atom.family((_instance: string) => Atom.make(0));

export function KeybindingsSettingsPage() {
  const { state } = useSettingsPrototype();
  const instance = useId();
  const [rules, setRules] = useAtom(rulesAtom(instance));
  const [search, setSearch] = useAtom(searchAtom(instance));
  const [isAddingBinding, setIsAddingBinding] = useAtom(isAddingBindingAtom(instance));
  const [fileOpenCount, setFileOpenCount] = useAtom(fileOpenCountAtom(instance));
  const isClearedByJump = state.jumps.findLastIndex(isKeybindingTarget) >= search.at;
  const query = isClearedByJump ? "" : search.query;
  const setQuery = (next: string) => setSearch({ query: next, at: state.jumps.length });
  const isListReady = useDeferredValue(true, false);
  const shownQuery = useDeferredValue(query);
  const allRows = buildKeybindingRows(rules);
  const actions: KeybindingRowActions = {
    allRows,
    onSave: (row, key, when) => setRules(saveKeybindingRow(rules, row, key, when)),
    onReset: (row) => setRules(resetKeybindingRow(rules, row)),
    onUnassign: (row) => setRules(unassignKeybindingRow(rules, row)),
    onRemove: (row) => setRules(removeKeybindingRow(rules, row)),
  };

  return (
    <SettingsPageContainer>
      <div className="flex flex-col gap-2">
        <SettingsGroup>
          <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
            <KeybindingsSearchInput query={query} onChange={setQuery} />
            <Button
              type="button"
              variant="outline"
              disabled={isAddingBinding}
              onClick={() => setIsAddingBinding(true)}
            >
              <RiAddLine aria-hidden data-icon="inline-start" />
              Add keybinding
            </Button>
            <Tooltip>
              <TooltipTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => setFileOpenCount(fileOpenCount + 1)}
                    aria-label={`Open ${keybindingsFileName}`}
                  />
                }
              >
                <RiFileCodeLine aria-hidden />
              </TooltipTrigger>
              <TooltipContent side="top">Open {keybindingsFileName}</TooltipContent>
            </Tooltip>
          </div>
        </SettingsGroup>
        {fileOpenCount > 0 ? (
          <output key={fileOpenCount} className="px-3 text-xs text-muted-foreground sm:px-4">
            Opened {keybindingsFileName}
          </output>
        ) : null}
      </div>

      <div className="flex flex-col gap-8">
        {isAddingBinding ? (
          <SettingsGroup>
            <NewKeybindingSettingsRow
              allRows={allRows}
              onSave={(command, key, when) => {
                setRules(addKeybindingRule(rules, command, key, when));
                setIsAddingBinding(false);
              }}
              onCancel={() => setIsAddingBinding(false)}
            />
          </SettingsGroup>
        ) : null}
        {isListReady ? (
          <KeybindingsGroups rows={filterKeybindingRows(allRows, shownQuery)} actions={actions} />
        ) : (
          <KeybindingsGroupsSkeleton />
        )}
      </div>

      <KeybindingsFilePreview rules={rules} />
    </SettingsPageContainer>
  );
}
