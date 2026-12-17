// PROTOTYPE — throwaway (#1739).
import { Input } from "@cogwork/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@cogwork/ui/components/select";
import { Switch } from "@cogwork/ui/components/switch";
import { Textarea } from "@cogwork/ui/components/textarea";
import type { ReactNode } from "react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { SettingResetButton, SettingsInertControl, SettingsRow } from "./settings-prototype-layout";
import {
  autoSettleDaysTargetId,
  machineDescriptions,
  permissionModes,
} from "./settings-prototype-page-threads-data";
import { RowProblemMark, RowProblemStatus } from "./settings-prototype-problems";
import { isSetInWritableFile } from "./settings-prototype-resolve";
import { SettingRow, SettingValueControl, useSettingReadOnlyReason } from "./settings-prototype-row";
import { SettingSourceMark } from "./settings-prototype-source";

function LevelSettingRow({ settingKey, control }: { settingKey: string; control?: ReactNode }) {
  const { meta, state } = useSettingsPrototype();
  const setting = useSetting(settingKey);
  const readOnlyReason = useSettingReadOnlyReason(settingKey);
  const { definition } = setting;
  const valueKey = String(setting.value);
  const machineDescription =
    state.levelProjectId === null ? machineDescriptions[settingKey]?.(valueKey) : undefined;
  const ownStatus = definition.statusByValue?.[valueKey];
  const showsProblemStatus = setting.problems.length > 0 && state.problemVariant !== "B";
  const canReset = readOnlyReason === null && isSetInWritableFile(meta.files, state.levelProjectId, settingKey);
  const shownControl = control ?? <SettingValueControl settingKey={settingKey} />;
  return (
    <SettingsRow
      id={settingRowId(settingKey)}
      title={definition.title}
      description={machineDescription ?? definition.description}
      status={
        ownStatus || showsProblemStatus ? (
          <>
            {ownStatus}
            <RowProblemStatus problems={setting.problems} />
          </>
        ) : null
      }
      reset={
        canReset ? (
          <SettingResetButton
            ariaLabel={meta.words.reset.ariaLabel(definition.title)}
            tooltip={state.levelProjectId === null ? meta.words.reset.machine : meta.words.reset.project}
            onClick={setting.reset}
          />
        ) : null
      }
      sourceMark={
        <>
          <SettingSourceMark settingKey={settingKey} />
          <RowProblemMark problems={setting.problems} />
        </>
      }
      control={
        readOnlyReason === null ? (
          shownControl
        ) : (
          <SettingsInertControl message={readOnlyReason}>{shownControl}</SettingsInertControl>
        )
      }
    />
  );
}

function ModelPickers({
  modelKey,
  effortKey,
  noModelValue,
}: {
  modelKey: string;
  effortKey: string;
  noModelValue?: string;
}) {
  const model = useSetting(modelKey);
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-end gap-1.5">
      <SettingValueControl settingKey={modelKey} />
      {model.value === noModelValue ? null : <SettingValueControl settingKey={effortKey} />}
    </div>
  );
}

function PermissionsControl() {
  const permissions = useSetting("threads.permissions");
  const current = permissionModes.find((mode) => mode.value === permissions.value);
  return (
    <Select
      value={String(permissions.value)}
      onValueChange={(next) => {
        if (typeof next === "string") permissions.set(next);
      }}
    >
      <SelectTrigger size="sm" aria-label="Default permissions">
        <SelectValue>{current?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent align="end" alignItemWithTrigger={false}>
        {permissionModes.map((mode) => (
          <SelectItem key={mode.value} value={mode.value} className="min-w-64">
            <div className="grid gap-0.5">
              <span className="font-medium">{mode.label}</span>
              <span className="text-xs leading-4 text-muted-foreground">{mode.description}</span>
            </div>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function NewThreadsRows() {
  return (
    <>
      <LevelSettingRow
        settingKey="threads.defaultModel"
        control={
          <ModelPickers
            modelKey="threads.defaultModel"
            effortKey="threads.defaultModelEffort"
            noModelValue="automatic"
          />
        }
      />
      <LevelSettingRow settingKey="threads.permissions" control={<PermissionsControl />} />
      <LevelSettingRow settingKey="threads.workspace" />
    </>
  );
}

export function FallbackModelRow() {
  return (
    <SettingRow
      settingKey="threads.fallbackModel"
      control={
        <ModelPickers
          modelKey="threads.fallbackModel"
          effortKey="threads.fallbackModelEffort"
          noModelValue="none"
        />
      }
    />
  );
}

export function TextGenerationModelRow() {
  return (
    <SettingRow
      settingKey="threads.textGenerationModel"
      control={
        <ModelPickers modelKey="threads.textGenerationModel" effortKey="threads.textGenerationEffort" />
      }
    />
  );
}

function AutoSettleDaysRow({ days, onCommit }: { days: number; onCommit: (days: number) => void }) {
  const commit = (text: string) => {
    const next = Math.min(90, Math.max(1, Math.round(Number(text))));
    if (Number.isFinite(next) && next !== days) onCommit(next);
  };
  return (
    <SettingsRow
      id={autoSettleDaysTargetId}
      title="Days of inactivity before auto-settle"
      description="Any new activity un-settles a thread automatically."
      control={
        <Input
          key={days}
          type="number"
          min={1}
          max={90}
          className="h-7 w-full sm:w-24"
          defaultValue={days}
          aria-label="Days of inactivity before auto-settle"
          onBlur={(event) => commit(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit(event.currentTarget.value);
          }}
        />
      }
    />
  );
}

export function AutoSettleRows() {
  const afterDays = useSetting("threads.autoSettleAfterDays");
  const days = typeof afterDays.value === "number" ? afterDays.value : null;
  return (
    <>
      <SettingRow settingKey="threads.autoSettleOnMerge" />
      <SettingRow
        settingKey="threads.autoSettleAfterDays"
        control={
          <Switch
            aria-label="Auto-settle inactive threads"
            checked={days !== null}
            onCheckedChange={(on) => afterDays.set(on ? 7 : null)}
          />
        }
      />
      {days === null ? null : (
        <>
          <AutoSettleDaysRow days={days} onCommit={afterDays.set} />
          <SettingRow settingKey="threads.autoSettleKeepPullRequests" />
        </>
      )}
    </>
  );
}

export function TitleInstructionsRow() {
  const instructions = useSetting("threads.titleInstructions");
  const text = String(instructions.value ?? "");
  return (
    <SettingRow settingKey="threads.titleInstructions" control={null}>
      <div className="mt-3 max-w-2xl pb-3.5">
        <Textarea
          key={text}
          aria-label="Thread title instructions"
          rows={4}
          defaultValue={text}
          placeholder="Keep titles to a few words. Lead with the main subject."
          onBlur={(event) => {
            const next = event.target.value.trim();
            if (next !== text) instructions.set(next);
          }}
        />
      </div>
    </SettingRow>
  );
}
