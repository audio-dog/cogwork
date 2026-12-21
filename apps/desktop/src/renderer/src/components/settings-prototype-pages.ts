// PROTOTYPE — throwaway (#1739).
import {
  RiArchiveLine,
  RiEqualizer2Line,
  RiFileEditLine,
  RiGitBranchLine,
  RiInformationLine,
  RiKey2Line,
  RiKeyboardLine,
  RiLayoutMasonryLine,
  RiMessage2Line,
  RiNodeTree,
  RiPaletteLine,
  RiPlugLine,
  RiQuestionAnswerLine,
  RiRobot2Line,
} from "@remixicon/react";
import type { ComponentType } from "react";

import type { SettingsPageId } from "./settings-prototype-definitions";
import { aboutSections } from "./settings-prototype-page-about-data";
import { appearanceSections } from "./settings-prototype-page-appearance-data";
import { archiveSections } from "./settings-prototype-page-archive-data";
import { chatSections } from "./settings-prototype-page-chat-data";
import { diffsSections } from "./settings-prototype-page-diffs-data";
import { generalSections } from "./settings-prototype-page-general-data";
import { harnessesSections } from "./settings-prototype-page-harnesses-data";
import { keybindingsSections } from "./settings-prototype-page-keybindings-data";
import { projectsSections } from "./settings-prototype-page-projects-data";
import { sourceControlSections } from "./settings-prototype-page-source-control-data";
import { threadsSections } from "./settings-prototype-page-threads-data";
import { toolsSections } from "./settings-prototype-page-tools-data";
import { worktreesSections } from "./settings-prototype-page-worktrees-data";

export interface SettingsSearchTarget {
  readonly id: string;
  readonly title: string;
  readonly searchTerms?: string;
}

export interface SettingsSectionLayout {
  readonly id: string;
  readonly title: string;
  readonly customTargets?: ReadonlyArray<SettingsSearchTarget>;
}

export interface SettingsPageLayout {
  readonly label: string;
  readonly icon: ComponentType<{ className?: string }>;
  readonly hasProjectSelector: boolean;
  readonly sections: ReadonlyArray<SettingsSectionLayout>;
}

export const settingsPages: Readonly<Record<SettingsPageId, SettingsPageLayout>> = {
  general: { label: "General", icon: RiEqualizer2Line, hasProjectSelector: false, sections: generalSections },
  appearance: {
    label: "Appearance",
    icon: RiPaletteLine,
    hasProjectSelector: false,
    sections: appearanceSections,
  },
  chat: { label: "Chat", icon: RiMessage2Line, hasProjectSelector: false, sections: chatSections },
  diffs: {
    label: "Diffs & pull requests",
    icon: RiFileEditLine,
    hasProjectSelector: false,
    sections: diffsSections,
  },
  keybindings: {
    label: "Keybindings",
    icon: RiKeyboardLine,
    hasProjectSelector: true,
    sections: keybindingsSections,
  },
  harnesses: {
    label: "Harnesses",
    icon: RiRobot2Line,
    hasProjectSelector: true,
    sections: harnessesSections,
  },
  tools: { label: "Tools", icon: RiPlugLine, hasProjectSelector: true, sections: toolsSections },
  threads: {
    label: "Threads",
    icon: RiQuestionAnswerLine,
    hasProjectSelector: true,
    sections: threadsSections,
  },
  projects: {
    label: "Projects",
    icon: RiLayoutMasonryLine,
    hasProjectSelector: true,
    sections: projectsSections,
  },
  "source-control": {
    label: "Source control & issues",
    icon: RiGitBranchLine,
    hasProjectSelector: true,
    sections: sourceControlSections,
  },
  worktrees: { label: "Worktrees", icon: RiNodeTree, hasProjectSelector: true, sections: worktreesSections },
  secrets: { label: "Secrets", icon: RiKey2Line, hasProjectSelector: true, sections: [] },
  about: { label: "About", icon: RiInformationLine, hasProjectSelector: false, sections: aboutSections },
  archive: { label: "Archive", icon: RiArchiveLine, hasProjectSelector: true, sections: archiveSections },
};

export interface SettingsNavGroup {
  readonly heading: string;
  readonly headingHidden?: true;
  readonly pages: ReadonlyArray<SettingsPageId>;
}

export const settingsNavGroups: ReadonlyArray<SettingsNavGroup> = [
  {
    heading: "Preferences",
    headingHidden: true,
    pages: ["general", "appearance", "chat", "diffs", "keybindings"],
  },
  { heading: "Agents", pages: ["harnesses", "tools", "threads"] },
  { heading: "Code", pages: ["projects", "source-control", "worktrees"] },
  { heading: "More", headingHidden: true, pages: ["about", "archive"] },
];

export const settingsPageIds = settingsNavGroups.flatMap((group) => group.pages);

export const pageOf = (value: string | undefined): SettingsPageId =>
  settingsPageIds.find((page) => page === value) ?? "general";
