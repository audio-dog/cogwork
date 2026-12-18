// PROTOTYPE — throwaway (#1739).
import { Switch } from "@cogwork/ui/components/switch";
import { Textarea } from "@cogwork/ui/components/textarea";

import { useSetting } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { AdvancedSettings, SettingsPageContainer, SettingsSection } from "./settings-prototype-layout";
import { SettingsModelPicker } from "./settings-prototype-page-model-picker";
import {
  issueTrackersSectionId,
  versionControlSectionId,
  writerModelOff,
  writerModelWhenTurnedOn,
  writingInstructionsPlaceholder,
} from "./settings-prototype-page-source-control-data";
import { GithubRow, GitRow, RescanButton } from "./settings-prototype-page-source-control-hosts";
import { LinearTrackerRow } from "./settings-prototype-page-source-control-trackers";
import { SettingRow, SettingsLayoutSection } from "./settings-prototype-row";

function WritingInstructions() {
  const instructions = useSetting("sourceControl.writingInstructions");
  const text = String(instructions.value ?? "");
  return (
    <div className="mt-3 max-w-2xl pb-3.5">
      <Textarea
        key={text}
        aria-label={instructions.definition.title}
        rows={4}
        defaultValue={text}
        placeholder={writingInstructionsPlaceholder}
        onBlur={(event) => {
          const next = event.target.value.trim();
          if (next !== text) instructions.set(next);
        }}
      />
    </div>
  );
}

function WritingStyleRow() {
  const style = useSetting("sourceControl.writingStyle");
  return (
    <SettingRow settingKey="sourceControl.writingStyle">
      {style.value === "custom" ? <WritingInstructions /> : null}
    </SettingRow>
  );
}

function WriterModelControl() {
  const model = useSetting("sourceControl.writerModel");
  const { definition } = model;
  const usesDedicatedModel = model.value !== writerModelOff;
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {usesDedicatedModel ? <SettingsModelPicker settingKey="sourceControl.writerModel" /> : null}
      <Switch
        checked={usesDedicatedModel}
        onCheckedChange={(checked) => model.set(checked ? writerModelWhenTurnedOn : writerModelOff)}
        aria-label={definition.ariaLabel}
      />
    </div>
  );
}

export function SourceControlSettingsPage() {
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="source-control-repositories" />
      <SettingsSection id={versionControlSectionId} title="Version Control" headerAction={<RescanButton />}>
        <GitRow />
      </SettingsSection>
      <SettingsSection id="source-control-providers" title="Source control providers">
        <GithubRow />
      </SettingsSection>
      <SettingsSection id={issueTrackersSectionId} title="Issue trackers">
        <LinearTrackerRow />
      </SettingsSection>
      <SettingsLayoutSection id="source-control-text-generation">
        <WritingStyleRow />
        <AdvancedSettings
          targetIds={[
            settingRowId("sourceControl.followPullRequestTemplates"),
            settingRowId("sourceControl.writerModel"),
          ]}
        >
          <SettingRow settingKey="sourceControl.followPullRequestTemplates" />
          <SettingRow settingKey="sourceControl.writerModel" control={<WriterModelControl />} />
        </AdvancedSettings>
      </SettingsLayoutSection>
    </SettingsPageContainer>
  );
}
