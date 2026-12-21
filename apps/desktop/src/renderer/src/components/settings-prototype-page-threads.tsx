// PROTOTYPE — throwaway (#1739).
import { useSettingsPrototype } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { AdvancedSettings, SettingsPageContainer } from "./settings-prototype-layout";
import {
  AutoSettleRows,
  FallbackModelRow,
  NewThreadsRows,
  TextGenerationModelRow,
  TitleInstructionsRow,
} from "./settings-prototype-page-threads-rows";
import { SnoozeOptionsRow } from "./settings-prototype-page-threads-snooze";
import { SettingRow, SettingsLayoutSection } from "./settings-prototype-row";

export function ThreadsSettingsPage() {
  const { state } = useSettingsPrototype();
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="new-projects">
        <SettingRow settingKey="threads.addProjectBaseDirectory" />
        <SettingRow settingKey="threads.ghqCloneLayout" />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="new-threads">
        <NewThreadsRows />
      </SettingsLayoutSection>
      {state.levelProjectId === null ? (
        <SettingsLayoutSection id="snooze">
          <SnoozeOptionsRow />
        </SettingsLayoutSection>
      ) : null}
      <SettingsLayoutSection id="usage-limits">
        <FallbackModelRow />
        <SettingRow settingKey="threads.runsUseFallbackModel" />
        <SettingRow settingKey="threads.autoResumeLimited" />
        <SettingRow settingKey="threads.snoozeLimited" />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="restarts">
        <SettingRow settingKey="threads.continueAfterRestart" />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="auto-settle">
        <AutoSettleRows />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="text-generation">
        <TextGenerationModelRow />
        <AdvancedSettings
          targetIds={[settingRowId("threads.titleInstructions"), settingRowId("threads.responseStreaming")]}
        >
          <TitleInstructionsRow />
          <SettingRow settingKey="threads.responseStreaming" />
        </AdvancedSettings>
      </SettingsLayoutSection>
    </SettingsPageContainer>
  );
}
