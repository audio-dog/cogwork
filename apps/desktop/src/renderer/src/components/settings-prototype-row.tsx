// PROTOTYPE — throwaway (#1739).
import { Button } from "@cogwork/ui/components/button";
import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { Switch } from "@cogwork/ui/components/switch";
import type { ComponentType, ReactNode } from "react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingsFilePath } from "./settings-prototype-data";
import {
  settingDefinitions,
  type SettingControl,
  type SettingDefinition,
  type SettingOption,
  settingRowId,
  type SettingValue,
} from "./settings-prototype-definitions";
import {
  SettingResetButton,
  SettingsInertControl,
  SettingsPageContainer,
  SettingsRow,
  SettingsSection,
} from "./settings-prototype-layout";
import { settingsPages } from "./settings-prototype-pages";
import { RowProblemMark, RowProblemStatus } from "./settings-prototype-problems";
import {
  isSetInWritableFile,
  readSettingsFile,
  type SettingsFileParseError,
  type SettingsFileRef,
  writableFileParseError,
  writableFileRef,
} from "./settings-prototype-resolve";
import type { SettingsWords } from "./settings-prototype-words";

interface ControlProps {
  readonly definition: SettingDefinition;
  readonly value: SettingValue;
  readonly onChange: (value: SettingValue) => void;
}

const labelOf = (definition: SettingDefinition) => definition.ariaLabel ?? definition.title;

function SwitchControl({ definition, value, onChange }: ControlProps) {
  return <Switch checked={value === true} onCheckedChange={onChange} aria-label={labelOf(definition)} />;
}

function SelectOptionIcon({ option }: { option: SettingOption | undefined }) {
  const Icon = option?.icon;
  if (!Icon) return null;
  return <Icon className="text-muted-foreground" />;
}

function SelectOptionText({ option }: { option: SettingOption }) {
  if (!option.description) {
    return (
      <>
        <SelectOptionIcon option={option} />
        {option.label}
      </>
    );
  }
  return (
    <span className="flex flex-col gap-0.5">
      <span className="flex items-center gap-1.5 font-medium">
        <SelectOptionIcon option={option} />
        {option.label}
      </span>
      <span className="max-w-72 text-xs whitespace-normal text-muted-foreground">{option.description}</span>
    </span>
  );
}

function SelectControl({ definition, value, onChange }: ControlProps) {
  if (definition.control.kind !== "select") return null;
  const { options, triggerClassName } = definition.control;
  return (
    <Select
      items={options}
      value={String(value)}
      onValueChange={(next) => {
        if (typeof next === "string") onChange(next);
      }}
    >
      <SelectTrigger size="sm" className={triggerClassName} aria-label={labelOf(definition)}>
        <SelectOptionIcon option={options.find((option) => option.value === value)} />
        <SelectValue />
      </SelectTrigger>
      <SelectContent
        align="end"
        alignItemWithTrigger={false}
        className="w-auto max-w-(--available-width) min-w-(--anchor-width)"
      >
        <SelectGroup>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <SelectOptionText option={option} />
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  );
}

function TextControl({ definition, value, onChange }: ControlProps) {
  if (definition.control.kind !== "text") return null;
  const text = String(value ?? "");
  return (
    <Input
      key={text}
      aria-label={labelOf(definition)}
      autoCapitalize="none"
      spellCheck={false}
      placeholder={definition.control.placeholder}
      defaultValue={text}
      onBlur={(event) => {
        const next = event.target.value.trim();
        if (next !== text) onChange(next);
      }}
    />
  );
}

function NumberControl({ definition, value, onChange }: ControlProps) {
  const control = definition.control;
  if (control.kind !== "number") return null;
  const commit = (text: string) => {
    const next = Math.min(control.maximum, Math.max(control.minimum, Math.round(Number(text))));
    if (Number.isFinite(next) && next !== value) onChange(next);
  };
  return (
    <div className="flex items-center gap-3">
      {typeof value === "number" ? (
        <span className="flex items-center gap-2">
          <Input
            key={value}
            type="number"
            aria-label={`${labelOf(definition)} in ${control.unit}`}
            min={control.minimum}
            max={control.maximum}
            step={1}
            defaultValue={value}
            className="h-7 w-20 text-right"
            onBlur={(event) => commit(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            }}
          />
          <span aria-hidden="true" className="text-xs">
            {value === 1 ? "day" : control.unit}
          </span>
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">Off</span>
      )}
      <Switch
        aria-label={labelOf(definition)}
        checked={value !== null}
        onCheckedChange={(on) => onChange(on ? control.valueWhenTurnedOn : null)}
      />
    </div>
  );
}

const controlsByKind: Readonly<Record<SettingControl["kind"], ComponentType<ControlProps>>> = {
  switch: SwitchControl,
  select: SelectControl,
  text: TextControl,
  number: NumberControl,
};

interface ReadOnlyFacts {
  readonly definition: SettingDefinition;
  readonly levelProjectId: string | null;
  readonly parseError: SettingsFileParseError | null;
}

const readOnlyReasons: ReadonlyArray<{
  readonly applies: (facts: ReadOnlyFacts) => boolean;
  readonly message: (words: SettingsWords, facts: ReadOnlyFacts) => string;
}> = [
  {
    applies: (facts) => facts.levelProjectId !== null && !facts.definition.projectCanOverride,
    message: (words) => words.readOnly.projectCannotOverride,
  },
  {
    applies: (facts) => facts.parseError !== null,
    message: (words, facts) =>
      words.readOnly.fileDoesNotParse(settingsFilePath(writableFileRef(facts.levelProjectId))),
  },
];

export function useSettingReadOnlyReason(settingKey: string) {
  const { meta, state } = useSettingsPrototype();
  const { definition } = useSetting(settingKey);
  const facts: ReadOnlyFacts = {
    definition,
    levelProjectId: state.levelProjectId,
    parseError: writableFileParseError(meta.files, state.levelProjectId),
  };
  return readOnlyReasons.find((reason) => reason.applies(facts))?.message(meta.words, facts) ?? null;
}

export function SettingValueControl({ settingKey }: { settingKey: string }) {
  const setting = useSetting(settingKey);
  const Control = controlsByKind[setting.definition.control.kind];
  return <Control definition={setting.definition} value={setting.value} onChange={setting.set} />;
}

function SettingReset({ settingKey }: { settingKey: string }) {
  const { meta, state } = useSettingsPrototype();
  const setting = useSetting(settingKey);
  return (
    <SettingResetButton
      ariaLabel={meta.words.reset.ariaLabel(setting.definition.title)}
      tooltip={state.levelProjectId === null ? meta.words.reset.machine : meta.words.reset.project}
      onClick={setting.reset}
    />
  );
}

export function SettingRow({
  settingKey,
  control,
  children,
}: {
  settingKey: string;
  control?: ReactNode;
  children?: ReactNode;
}) {
  const { meta, state } = useSettingsPrototype();
  const setting = useSetting(settingKey);
  const readOnlyReason = useSettingReadOnlyReason(settingKey);
  const { definition } = setting;
  const valueKey = String(setting.value);
  const ownStatus = definition.statusByValue?.[valueKey];
  const showsProblemStatus = setting.problems.length > 0 && state.problemVariant !== "B";
  const canReset = readOnlyReason === null && isSetInWritableFile(meta.files, state.levelProjectId, settingKey);
  const shownControl = control === undefined ? <SettingValueControl settingKey={settingKey} /> : control;
  return (
    <SettingsRow
      id={settingRowId(settingKey)}
      title={definition.title}
      description={definition.descriptionByValue?.[valueKey] ?? definition.description}
      status={
        ownStatus || showsProblemStatus ? (
          <>
            {ownStatus}
            <RowProblemStatus problems={setting.problems} />
          </>
        ) : null
      }
      reset={canReset ? <SettingReset settingKey={settingKey} /> : null}
      problemMark={<RowProblemMark problems={setting.problems} />}
      control={
        readOnlyReason === null || !shownControl ? (
          shownControl
        ) : (
          <SettingsInertControl message={readOnlyReason}>{shownControl}</SettingsInertControl>
        )
      }
    >
      {readOnlyReason !== null && children ? (
        <div inert className="opacity-50">
          {children}
        </div>
      ) : (
        children
      )}
    </SettingsRow>
  );
}

export const settingsFileRowId = (kind: SettingsFileRef["kind"]) => `settings-file-${kind}`;

export function SettingsFileRow({ file }: { file: SettingsFileRef }) {
  const { actions, meta } = useSettingsPrototype();
  const path = settingsFilePath(file);
  const exists = readSettingsFile(meta.files, file) !== null;
  return (
    <SettingsRow
      id={settingsFileRowId(file.kind)}
      title={meta.words.file[file.kind]}
      description={<code className="font-mono">{path}</code>}
      status={exists ? null : meta.words.noFile}
      control={
        <Button
          size="sm"
          variant="outline"
          disabled={!exists}
          aria-label={meta.words.openFile(path)}
          onClick={() => actions.openFile(file)}
        >
          Open
        </Button>
      }
    />
  );
}

export function SettingsLayoutSection({ id, children }: { id: string; children?: ReactNode }) {
  const { state } = useSettingsPrototype();
  const section = settingsPages[state.page].sections.find((candidate) => candidate.id === id);
  if (!section) throw new Error(`The page ${state.page} has no section ${id} in its layout`);
  const rowsOfDefinitions = settingDefinitions
    .filter((definition) => definition.page === state.page && definition.section === id)
    .map((definition) => <SettingRow key={definition.key} settingKey={definition.key} />);
  return (
    <SettingsSection id={id} title={section.title}>
      {children ?? rowsOfDefinitions}
    </SettingsSection>
  );
}

export function DefinitionsPage() {
  const { state } = useSettingsPrototype();
  return (
    <SettingsPageContainer>
      {settingsPages[state.page].sections.map((section) => (
        <SettingsLayoutSection key={section.id} id={section.id} />
      ))}
    </SettingsPageContainer>
  );
}
