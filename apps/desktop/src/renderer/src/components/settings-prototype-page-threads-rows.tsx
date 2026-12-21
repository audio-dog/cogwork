// PROTOTYPE — throwaway (#1739).
import { Input } from "@cogwork/ui/components/input";
import { Switch } from "@cogwork/ui/components/switch";
import { Textarea } from "@cogwork/ui/components/textarea";
import * as Predicate from "effect/Predicate";
import type { ReactNode } from "react";

import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { SettingResetButton, SettingsInertControl, SettingsRow } from "./settings-prototype-layout";
import { SettingsModelControl } from "./settings-prototype-page-model-picker";
import { autoSettleDaysTargetId, machineDescriptions } from "./settings-prototype-page-threads-data";
import { RowProblemStatus } from "./settings-prototype-problems";
import { isSetInWritableFile } from "./settings-prototype-resolve";
import { SettingRow, SettingValueControl, useSettingReadOnlyReason } from "./settings-prototype-row";
import { settingsWords } from "./settings-prototype-words";

function LevelSettingRow({
  settingKey,
  control,
}: {
  settingKey: keyof typeof machineDescriptions;
  control?: ReactNode;
}) {
  const { meta, state } = useSettingsPrototype();
  const setting = useSetting(settingKey);
  const readOnlyReason = useSettingReadOnlyReason(settingKey);
  const { definition } = setting;
  const valueKey = String(setting.value);
  const machineDescription =
    state.levelProjectId === null ? machineDescriptions[settingKey](valueKey) : undefined;
  const ownStatus = definition.statusByValue?.[valueKey];
  const showsProblemStatus = setting.problems.length > 0;
  const canReset =
    readOnlyReason === null && isSetInWritableFile(meta.files, state.levelProjectId, settingKey);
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
            ariaLabel={settingsWords.reset.ariaLabel(definition.title)}
            tooltip={
              state.levelProjectId === null ? settingsWords.reset.machine : settingsWords.reset.project
            }
            onClick={setting.reset}
          />
        ) : null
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

export function NewThreadsRows() {
  return (
    <>
      <LevelSettingRow
        settingKey="threads.defaultModel"
        control={
          <SettingsModelControl modelKey="threads.defaultModel" effortKey="threads.defaultModelEffort" />
        }
      />
      <LevelSettingRow settingKey="threads.permissions" />
      <LevelSettingRow settingKey="threads.workspace" />
    </>
  );
}

export function FallbackModelRow() {
  return (
    <SettingRow
      settingKey="threads.fallbackModel"
      control={
        <SettingsModelControl modelKey="threads.fallbackModel" effortKey="threads.fallbackModelEffort" />
      }
    />
  );
}

export function TextGenerationModelRow() {
  return (
    <SettingRow
      settingKey="threads.textGenerationModel"
      control={
        <SettingsModelControl
          modelKey="threads.textGenerationModel"
          effortKey="threads.textGenerationEffort"
        />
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
  const days = Predicate.isNumber(afterDays.value) ? afterDays.value : null;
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
