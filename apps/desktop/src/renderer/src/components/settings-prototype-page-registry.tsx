// PROTOTYPE — throwaway (#1739).
import type { ComponentType } from "react";

import { useSettingsPrototype } from "./settings-prototype-context";
import type { SettingsPageId } from "./settings-prototype-definitions";
import { AboutSettingsPage } from "./settings-prototype-page-about";
import { AppearanceSettingsPage } from "./settings-prototype-page-appearance";
import { ArchiveSettingsPage } from "./settings-prototype-page-archive";
import { ChatSettingsPage } from "./settings-prototype-page-chat";
import { DiffsSettingsPage } from "./settings-prototype-page-diffs";
import { GeneralSettingsPage } from "./settings-prototype-page-general";
import { HarnessesSettingsPage } from "./settings-prototype-page-harnesses";
import { KeybindingsSettingsPage } from "./settings-prototype-page-keybindings";
import { ProjectsSettingsPage } from "./settings-prototype-page-projects";
import { SourceControlSettingsPage } from "./settings-prototype-page-source-control";
import { ThreadsSettingsPage } from "./settings-prototype-page-threads";
import { ToolsSettingsPage } from "./settings-prototype-page-tools";
import { WorktreesSettingsPage } from "./settings-prototype-page-worktrees";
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

export function SettingsPageContent() {
  const { state } = useSettingsPrototype();
  const Page = customPages[state.page] ?? DefinitionsPage;
  return <Page key={`${state.page}:${state.levelProjectId}`} />;
}
