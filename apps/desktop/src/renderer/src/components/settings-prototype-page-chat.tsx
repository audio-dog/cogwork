// PROTOTYPE — throwaway (#1739).
import { useSetting, useSettingsPrototype } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import {
  AdvancedSettings,
  SettingResetButton,
  SettingsPageContainer,
  SettingsRow,
} from "./settings-prototype-layout";
import { followUpDescriptionBySendShortcut } from "./settings-prototype-page-chat-data";
import { isSetInWritableFile } from "./settings-prototype-resolve";
import { SettingRow, SettingsLayoutSection, SettingValueControl } from "./settings-prototype-row";
import { settingsWords } from "./settings-prototype-words";

const followUpKey = "followUps.behavior";

function FollowUpBehaviorRow() {
  const { meta, state } = useSettingsPrototype();
  const followUp = useSetting(followUpKey);
  const sendShortcut = useSetting("composer.sendShortcut");
  const canReset = isSetInWritableFile(meta.files, state.levelProjectId, followUpKey);
  return (
    <SettingsRow
      id={settingRowId(followUpKey)}
      title={followUp.definition.title}
      description={
        followUpDescriptionBySendShortcut.get(String(sendShortcut.value)) ?? followUp.definition.description
      }
      reset={
        canReset ? (
          <SettingResetButton
            ariaLabel={settingsWords.reset.ariaLabel(followUp.definition.title)}
            tooltip={settingsWords.reset.machine}
            onClick={followUp.reset}
          />
        ) : null
      }
      control={<SettingValueControl settingKey={followUpKey} />}
    />
  );
}

export function ChatSettingsPage() {
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="composer">
        <SettingRow settingKey="composer.richText" />
        <SettingRow settingKey="composer.sendShortcut" />
        <AdvancedSettings targetIds={[settingRowId("composer.showSkillsInSlashMenu")]}>
          <SettingRow settingKey="composer.showSkillsInSlashMenu" />
        </AdvancedSettings>
      </SettingsLayoutSection>
      <SettingsLayoutSection id="follow-ups">
        <FollowUpBehaviorRow />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="side-threads" />
      <SettingsLayoutSection id="activity" />
    </SettingsPageContainer>
  );
}
