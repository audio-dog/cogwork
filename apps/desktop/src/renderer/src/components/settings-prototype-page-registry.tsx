// PROTOTYPE — throwaway (#1739).
import type { ComponentType } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import type { SettingsPageId } from "./settings-prototype-definitions";
import { SettingsPageContainer, SettingsSection } from "./settings-prototype-layout";
import { AppearanceSettingsPage } from "./settings-prototype-page-appearance";
import { ChatSettingsPage } from "./settings-prototype-page-chat";
import { DiffsSettingsPage } from "./settings-prototype-page-diffs";
import { KeybindingsSettingsPage } from "./settings-prototype-page-keybindings";
import { HarnessesSettingsPage } from "./settings-prototype-page-harnesses";
import { ToolsSettingsPage } from "./settings-prototype-page-tools";
import { ThreadsSettingsPage } from "./settings-prototype-page-threads";
import { ProjectsSettingsPage } from "./settings-prototype-page-projects";
import { SourceControlSettingsPage } from "./settings-prototype-page-source-control";
import { AboutSettingsPage } from "./settings-prototype-page-about";
import { ArchiveSettingsPage } from "./settings-prototype-page-archive";
import { GeneralSettingsPage } from "./settings-prototype-page-general";
import { WorktreesSettingsPage } from "./settings-prototype-page-worktrees";
import { ProblemFileGroups, useSelectionProblems } from "./settings-prototype-problems";
import { DefinitionsPage } from "./settings-prototype-row";

const customPages: Readonly<Partial<Record<SettingsPageId, ComponentType>>> = {
  general: GeneralSettingsPage,
  worktrees: WorktreesSettingsPage,
  appearance: AppearanceSettingsPage,
  chat: ChatSettingsPage,
  diffs: DiffsSettingsPage,
  keybindings: KeybindingsSettingsPage,
  harnesses: HarnessesSettingsPage,
  tools: ToolsSettingsPage,
  threads: ThreadsSettingsPage,
  projects: ProjectsSettingsPage,
  "source-control": SourceControlSettingsPage,
  about: AboutSettingsPage,
  archive: ArchiveSettingsPage,
};

function ProblemsPage() {
  const { meta } = useSettingsPrototype();
  const problems = useSelectionProblems();
  return (
    <SettingsPageContainer>
      <SettingsSection title={meta.words.problem.heading}>
        <div className="px-3 py-3 sm:px-4">
          {problems.length > 0 ? (
            <ProblemFileGroups problems={problems} />
          ) : (
            <p className="text-xs text-muted-foreground">{meta.words.problem.none}</p>
          )}
        </div>
      </SettingsSection>
    </SettingsPageContainer>
  );
}

export function SettingsPageContent() {
  const { state } = useSettingsPrototype();
  if (state.showsProblemsPage) return <ProblemsPage />;
  const Page = customPages[state.page] ?? DefinitionsPage;
  return <Page key={`${state.page}:${state.levelProjectId}`} />;
}
