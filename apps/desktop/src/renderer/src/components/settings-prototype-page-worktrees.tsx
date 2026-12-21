// PROTOTYPE — throwaway (#1739).
import { Textarea } from "@cogwork/ui/components/textarea";
import { useAtom } from "@effect/atom-react";
import * as Atom from "effect/reactivity/Atom";
import { useId } from "react";

import { useSetting } from "./settings-prototype-context";
import { settingRowId } from "./settings-prototype-definitions";
import { AdvancedSettings, SettingsPageContainer } from "./settings-prototype-layout";
import {
  type CleanupReport,
  DeleteNowRow,
  emptyCleanupReport,
  initialCleanupReport,
  LastRunFold,
} from "./settings-prototype-page-worktrees-cleanup";
import { SettingRow, SettingsLayoutSection } from "./settings-prototype-row";

function BranchPrefixRow() {
  return <SettingRow settingKey="worktrees.branchPrefix" />;
}

function BranchInstructionsRow() {
  const instructions = useSetting("worktrees.branchInstructions");
  const text = String(instructions.value ?? "");
  return (
    <SettingRow settingKey="worktrees.branchInstructions" control={null}>
      <div className="mt-3 max-w-2xl pb-3.5">
        <Textarea
          key={text}
          aria-label={instructions.definition.title}
          rows={4}
          defaultValue={text}
          placeholder="Use julius/ followed by the issue ID and a short description."
          onBlur={(event) => {
            const next = event.target.value.trim();
            if (next !== text) instructions.set(next);
          }}
        />
      </div>
    </SettingRow>
  );
}

const branchRowsByNaming = new Map(
  Object.entries({ static: <BranchPrefixRow />, custom: <BranchInstructionsRow /> }),
);

function BranchNamingRows() {
  const naming = useSetting("worktrees.branchNaming");
  return (
    <>
      <SettingRow settingKey="worktrees.branchNaming" />
      {branchRowsByNaming.get(String(naming.value))}
    </>
  );
}

const cleanupReportAtom = Atom.family((_instance: string) =>
  Atom.make<CleanupReport | null>(initialCleanupReport),
);

export function WorktreesSettingsPage() {
  const [cleanupReport, setCleanupReport] = useAtom(cleanupReportAtom(useId()));
  return (
    <SettingsPageContainer>
      <SettingsLayoutSection id="worktree-creation">
        <SettingRow settingKey="worktrees.location" />
        <SettingRow settingKey="worktrees.startFromRemote" />
        <AdvancedSettings targetIds={[settingRowId("worktrees.submodules")]}>
          <SettingRow settingKey="worktrees.submodules" />
        </AdvancedSettings>
      </SettingsLayoutSection>
      <SettingsLayoutSection id="worktree-branches">
        <BranchNamingRows />
      </SettingsLayoutSection>
      <SettingsLayoutSection id="storage-worktrees">
        <SettingRow settingKey="worktrees.cleanup.onThreadDelete" />
        <SettingRow settingKey="worktrees.cleanup.onMerge" />
        <SettingRow settingKey="worktrees.cleanup.afterDays" />
        <DeleteNowRow report={cleanupReport} onRun={() => setCleanupReport(emptyCleanupReport)} />
        <LastRunFold report={cleanupReport} />
        <AdvancedSettings
          targetIds={[
            settingRowId("worktrees.cleanup.settledAfterDays"),
            settingRowId("worktrees.cleanup.unchanged"),
            settingRowId("worktrees.cleanup.keepWhen"),
          ]}
        >
          <SettingRow settingKey="worktrees.cleanup.settledAfterDays" />
          <SettingRow settingKey="worktrees.cleanup.unchanged" />
          <SettingRow settingKey="worktrees.cleanup.keepWhen" />
        </AdvancedSettings>
      </SettingsLayoutSection>
    </SettingsPageContainer>
  );
}
